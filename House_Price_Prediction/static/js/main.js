document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('themeToggle');
  if (localStorage.getItem('flask_theme') === 'dark') {
    document.body.classList.add('dark');
  }
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('dark');
      localStorage.setItem('flask_theme', document.body.classList.contains('dark') ? 'dark' : 'light');
    });
  }

  const areaCanvas = document.getElementById('areaPriceChart');
  if (areaCanvas && Array.isArray(window.HOUSING_RECORDS) && window.Chart) {
    new window.Chart(areaCanvas, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Area vs Price',
            data: window.HOUSING_RECORDS.map((r) => ({ x: r.Area, y: r.Price })),
            backgroundColor: 'rgba(29, 78, 216, 0.7)',
          },
        ],
      },
      options: { responsive: true },
    });
  }

  const predCanvas = document.getElementById('actualPredictedChart');
  if (predCanvas && Array.isArray(window.TEST_PAIRS) && window.Chart) {
    new window.Chart(predCanvas, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Actual vs Predicted',
            data: window.TEST_PAIRS.map((p) => ({ x: p.actual, y: p.predicted })),
            backgroundColor: 'rgba(2, 132, 199, 0.75)',
          },
        ],
      },
      options: { responsive: true },
    });
  }
});
