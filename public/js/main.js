document.addEventListener('DOMContentLoaded', () => {
  const deptSelect = document.getElementById('departmentSelect');
  const catSelect = document.getElementById('categorySelect');

  if (deptSelect && catSelect) {
    const allOptions = Array.from(catSelect.querySelectorAll('option[data-dept]'));

    function filterCategories() {
      const selectedDept = deptSelect.value;
      catSelect.value = '';
      allOptions.forEach((opt) => {
        const match = opt.getAttribute('data-dept') === selectedDept;
        opt.hidden = !match;
        opt.disabled = !match;
      });
    }

    deptSelect.addEventListener('change', filterCategories);
    filterCategories();
  }
});
