const assert = require('assert');

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

async function apiFetch(path, { method = 'GET', body = null, cookie = null } = {}) {
  const headers = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const setCookie = res.headers.get('set-cookie');
  const nextCookie = setCookie ? setCookie.split(';')[0] : cookie;
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, cookie: nextCookie };
}

async function loginAs(email, password = 'Password@123') {
  const res = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert.strictEqual(res.status, 200, `Expected 200 login for ${email}, got ${res.status}`);
  assert.ok(res.cookie, `Expected session cookie for ${email}`);
  return res.cookie;
}

async function runTests() {
  const results = [];
  function record(id, name, fn) {
    return fn()
      .then(() => results.push({ id, name, status: 'PASS' }))
      .catch((err) => {
        results.push({ id, name, status: 'FAIL', error: err.message });
        throw err;
      });
  }

  // TC-01: Unauthenticated API access returns 401
  await record('TC-01', 'Unauthenticated /api/requests returns 401', async () => {
    const res = await apiFetch('/api/requests');
    assert.strictEqual(res.status, 401);
  });

  // TC-02: Invalid login returns 401
  await record('TC-02', 'Invalid password returns 401', async () => {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'employee@servicedesk.local', password: 'WrongPassword!' },
    });
    assert.strictEqual(res.status, 401);
  });

  const empCookie = await loginAs('employee@servicedesk.local');
  const itMgrCookie = await loginAs('it.manager@servicedesk.local');
  const hrMgrCookie = await loginAs('hr.manager@servicedesk.local');
  const itAgentCookie = await loginAs('it.agent@servicedesk.local');
  const adminCookie = await loginAs('admin@servicedesk.local');

  // Lookup IT department & category + IT agent ID
  const deptsRes = await apiFetch('/api/departments', { cookie: empCookie });
  const itDept = deptsRes.json.data.find((d) => d.name === 'IT');
  assert.ok(itDept, 'IT department must exist');

  const catsRes = await apiFetch(`/api/departments/${itDept.id}/categories`, { cookie: empCookie });
  const itCat = catsRes.json.data[0];
  assert.ok(itCat, 'IT category must exist');

  const agentMe = await apiFetch('/api/auth/me', { cookie: itAgentCookie });
  const itAgentId = agentMe.json.data.id;

  // TC-03: Employee creates a service request with SLA deadlines
  let createdReqId;
  await record('TC-03', 'Employee creates IT request with ticketNumber and SLA deadlines', async () => {
    const res = await apiFetch('/api/requests', {
      method: 'POST',
      cookie: empCookie,
      body: {
        departmentId: itDept.id,
        categoryId: itCat.id,
        subject: 'E2E Test: Laptop VPN issue',
        description: 'Automated test verifying request creation and SLA calculation.',
        priority: 'HIGH',
      },
    });
    assert.strictEqual(res.status, 201);
    assert.ok(res.json.data.ticketNumber.startsWith('SD-'));
    assert.strictEqual(res.json.data.status, 'OPEN');
    assert.ok(res.json.data.resolutionDeadline);
    createdReqId = res.json.data.id;
  });

  // TC-04: Employee cannot assign agent (403)
  await record('TC-04', 'Employee blocked from assigning agent (403)', async () => {
    const res = await apiFetch(`/api/requests/${createdReqId}/assign`, {
      method: 'PATCH',
      cookie: empCookie,
      body: { agentId: itAgentId },
    });
    assert.strictEqual(res.status, 403);
  });

  // TC-05: HR Manager cannot access IT request (403)
  await record('TC-05', 'HR Manager blocked from accessing IT request (403)', async () => {
    const res = await apiFetch(`/api/requests/${createdReqId}`, { cookie: hrMgrCookie });
    assert.strictEqual(res.status, 403);
  });

  // TC-06: IT Manager assigns IT Agent (200 -> ASSIGNED)
  await record('TC-06', 'IT Manager assigns IT Agent (status becomes ASSIGNED)', async () => {
    const res = await apiFetch(`/api/requests/${createdReqId}/assign`, {
      method: 'PATCH',
      cookie: itMgrCookie,
      body: { agentId: itAgentId },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.json.data.status, 'ASSIGNED');
  });

  // TC-07: Agent posts public comment & internal note; employee sees only public comment
  await record('TC-07', 'Internal notes hidden from employee in comments API', async () => {
    const pub = await apiFetch(`/api/requests/${createdReqId}/comments`, {
      method: 'POST',
      cookie: itAgentCookie,
      body: { message: 'Public update: investigating VPN logs.', isInternal: false },
    });
    assert.strictEqual(pub.status, 201);

    const priv = await apiFetch(`/api/requests/${createdReqId}/comments`, {
      method: 'POST',
      cookie: itAgentCookie,
      body: { message: 'Internal note: check firewall token.', isInternal: true },
    });
    assert.strictEqual(priv.status, 201);

    const empComments = await apiFetch(`/api/requests/${createdReqId}/comments`, { cookie: empCookie });
    assert.strictEqual(empComments.status, 200);
    assert.strictEqual(empComments.json.data.length, 1);
    assert.strictEqual(empComments.json.data[0].isInternal, false);
  });

  // TC-08: Agent resolves request & Admin/Report APIs return live metrics
  await record('TC-08', 'Agent resolves request and Admin/SLA reports return 200', async () => {
    const res = await apiFetch(`/api/requests/${createdReqId}/status`, {
      method: 'PATCH',
      cookie: itAgentCookie,
      body: { status: 'RESOLVED', resolutionNotes: 'VPN profile reset.' },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.json.data.status, 'RESOLVED');

    const dash = await apiFetch('/api/dashboard/admin', { cookie: adminCookie });
    assert.strictEqual(dash.status, 200);
    assert.ok(dash.json.data.totalRequests >= 1);

    const rep = await apiFetch('/api/reports/sla', { cookie: adminCookie });
    assert.strictEqual(rep.status, 200);
  });

  console.log('E2E Test Results:');
  results.forEach((r) => console.log(`- [${r.status}] ${r.id}: ${r.name}`));
}

runTests().catch((err) => {
  console.error('E2E Test Failed:', err);
  process.exit(1);
});
