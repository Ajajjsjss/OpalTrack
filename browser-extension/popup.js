fetch('http://127.0.0.1:47321/api/ping')
  .then(r => r.json())
  .then(d => {
    const dot = document.getElementById('dot');
    const label = document.getElementById('label');
    if (d && d.status === 'ok') {
      dot.classList.add('ok');
      label.textContent = 'Verbunden mit OpalTrack';
    } else {
      dot.classList.add('err');
      label.textContent = 'OpalTrack nicht aktiv';
    }
  })
  .catch(() => {
    document.getElementById('dot').classList.add('err');
    document.getElementById('label').textContent = 'OpalTrack läuft nicht';
  });
