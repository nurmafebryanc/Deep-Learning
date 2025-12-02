document.addEventListener('DOMContentLoaded', ()=>{

  // NAVIGATION
  const links = document.querySelectorAll('.sidebar a');
  links.forEach(a=>{
    a.addEventListener('click', e=>{
      e.preventDefault();
      const page = a.dataset.page;
      showPanel(page);
      links.forEach(x=>x.classList.remove('active-link'));
      a.classList.add('active-link');
    });
  });

  function showPanel(id){
    document.querySelectorAll('.panel').forEach(p=>p.classList.add('hidden'));
    const el = document.getElementById(id);
    if(el) el.classList.remove('hidden');
    // scroll to top of main
    window.scrollTo(0,0);
  }

  // show welcome by default
  showPanel('welcome');

  // --- Calculator ---
  document.getElementById('calc-run').addEventListener('click', async ()=>{
    const a = document.getElementById('calc-a').value;
    const b = document.getElementById('calc-b').value;
    const op = document.getElementById('calc-op').value;
    const resDiv = document.getElementById('calc-result');
    const tableDiv = document.getElementById('truth-table');

    try {
      const r = await fetch('/api/calc', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({a,b,op})
      });
      const res = await r.json();
      if(res.ok){
        resDiv.innerHTML = `<b>Hasil (${op.toUpperCase()}):</b> ${res.result}`;
        const combos=[[0,0],[0,1],[1,0],[1,1]];
        let tableHTML=`<table><tr><th>A</th><th>B</th><th>Hasil (${op.toUpperCase()})</th></tr>`;
        combos.forEach(([x,y])=>{
          let h;
          switch(op){
            case 'and': h=x&y; break;
            case 'or': h=x|y; break;
            case 'xor': h=x^y; break;
            case 'nand': h=~(x&y)&1; break;
            case 'nor': h=~(x|y)&1; break;
            case 'xnor': h=~(x^y)&1; break;
          }
          tableHTML+=`<tr><td>${x}</td><td>${y}</td><td>${h}</td></tr>`;
        });
        tableHTML+=`</table>`;
        tableDiv.innerHTML=`<h4>Tabel Kebenaran</h4>${tableHTML}`;
      } else {
        resDiv.innerHTML=`<span style="color:red">${res.error||'Error'}</span>`;
        tableDiv.innerHTML='';
      }
    } catch(e){
      resDiv.textContent='Gagal menghubungi server';
      tableDiv.innerHTML='';
    }
  });

  // --- Prediksi kata ---
  document.getElementById('word-run').addEventListener('click', async ()=>{
    const text = document.getElementById('word-text').value;
    const resDiv = document.getElementById('word-result');
    try {
      const r = await fetch('/api/predict_word', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({text})
      });
      const res = await r.json();
      if(res.ok){
        resDiv.innerHTML = `<b>Prediksi Kalimat:</b> ${res.prediction}`;
      } else {
        resDiv.innerHTML = `<span style="color:red">${res.error||'Error'}</span>`;
      }
    } catch(e){
      resDiv.textContent='Gagal memuat prediksi';
    }
  });

  // --- Prediksi saham & Chart.js ---
  let chartPred = null;
  let chartComp = null;

  document.getElementById('stockForm').addEventListener('submit', async function(e){
    e.preventDefault();
    const symbol = document.getElementById('symbol').value.trim() || 'DUMMY';
    const model = document.getElementById('model').value || 'LSTM';
    const days = parseInt(document.getElementById('days').value) || 7;
    const resultBox = document.getElementById('result-box');

    try {
      const r = await fetch('/api/predict_stock', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ symbol, model, days })
      });
      const data = await r.json();
      if(!data.ok){
        alert(data.error || 'Gagal memproses prediksi');
        return;
      }

      // show meta
      resultBox.style.display = 'block';
      document.getElementById('modelUsed').textContent = data.model || model;
      document.getElementById('symbolUsed').textContent = data.symbol || symbol;
      document.getElementById('daysUsed').textContent = data.days || days;
      document.getElementById('prediction').textContent = data.prediction || '';

      // prepare arrays
      const labels = data.daysList || Array.from({length: days}, (_,i)=>`Hari ${i+1}`);
      const predicted = (data.predictions || labels.map(()=>0)).map(x => Number(x));
      const actual = (data.actual || labels.map(()=>null)).map(x => x===null?null:Number(x));

      // destroy old charts
      if(chartPred){ chartPred.destroy(); chartPred = null; }
      if(chartComp){ chartComp.destroy(); chartComp = null; }

      // chart predicted only
      const ctx1 = document.getElementById('stockChart').getContext('2d');
      chartPred = new Chart(ctx1, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [{
            label: `Prediksi Harga (${symbol})`,
            data: predicted,
            borderColor: "#2b4c7e",
            backgroundColor: "rgba(43,76,126,0.08)",
            borderWidth: 2,
            tension: 0.3,
            pointRadius: 3
          }]
        },
        options: { responsive: true, scales: { y: { beginAtZero:false } } }
      });

      // comparison chart
      const ctx2 = document.getElementById('comparisonChart').getContext('2d');
      chartComp = new Chart(ctx2, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'Aktual',
              data: actual,
              borderColor: "#ff6b6b",
              backgroundColor: "rgba(255,107,107,0.08)",
              borderWidth: 1.8,
              tension: 0.25,
              pointRadius: 3
            },
            {
              label: 'Prediksi',
              data: predicted,
              borderColor: "#2b4c7e",
              backgroundColor: "rgba(43,76,126,0.08)",
              borderWidth: 2,
              tension: 0.25,
              pointRadius: 3
            }
          ]
        },
        options: { responsive: true, scales: { y: { beginAtZero:false } } }
      });

    } catch(err){
      alert('Gagal memproses permintaan: '+err.message);
    }
  });

});
