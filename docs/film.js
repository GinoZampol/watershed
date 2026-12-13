// The first frame of each shot comes from takes.json, at 60 fps.
const shots = [
  ['Rapids', 0, 'Snow-covered firs on both sides of a river', 'Each fir grows from a branching model. In the river below, the shape of the channel guides the current and carries foam around the boulders.'],
  ['Ascent', 366, 'A rocky peak rising out of the clouds', 'The terrain starts with broad ridges. Repeated passes move loose rock downhill, leaving ledges on harder faces and fans of debris at the foot of the cliffs.'],
  ['Basin', 732, 'A turquoise lake beneath an alpine ridge', 'The sun shines through a moving field of clouds. The ground, trees, lake and mist all sample that same light, so one shadow sweeps across the entire valley.'],
  ['Descent', 976, 'Reflections of clouds and forest in the lake', 'A second camera looks at the valley from below the waterline. The renderer bends that reflected view with the slope of each ripple as the main camera descends.'],
  ['Breakers', 1220, 'White breakers along a tropical headland', 'Before the first wave arrives, the renderer maps rocks above and below the water. Their positions guide where the waves break and where spray lifts off the coast.'],
  ['Reef', 1464, 'Foam and clear shallows above a reef', 'Three scales of wind-driven waves overlap. Sunlight bends through the moving surface and gathers into bright lines on the seabed.'],
  ['Flight', 1831, 'A low pass over a wooded shoreline at sunset', 'As the camera lifts, watch the sky around the 33-second mark. Each bird beats its wings with coordinated rotations at its shoulders, elbows and wrists.'],
  ['Last Light', 2075, 'The sun setting over wooded islands', 'Look at the ridges behind the islands. The colour of the air changes with distance and the direction of the sun, separating one silhouette from the next.']
];
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const imagePath = i => pad(i + 1) + '-' + shots[i][0].toLowerCase().replace(' ', '-') + '.jpg';
let current = 0;
const frame = $('frame'), cinema = $('cinema'), film = $('film');

function showShot(i) {
  current = (i + shots.length) % shots.length;
  const [name, first, alt, note] = shots[current];
  $('counter').textContent = pad(current + 1) + ' / ' + pad(shots.length);
  $('frameTitle').textContent = name;
  $('note').textContent = note;
  $('full').href = $('still').src = imagePath(current);
  $('still').alt = alt + '. Open full-size still.';
  $('jump').textContent = '▶  Play from 00:' + pad(Math.floor(first / 60)) + '.' + Math.floor(first % 60 / 6);
  if (!frame.open) frame.showModal();
}

shots.forEach(([name], i) => {
  const button = document.createElement('button');
  const img = new Image();
  img.src = imagePath(i);
  img.alt = '';
  const number = document.createElement('span');
  number.textContent = pad(i + 1);
  const title = document.createElement('span');
  title.textContent = name;
  button.append(img, number, title);
  button.onclick = () => showShot(i);
  $('shots').append(button);
});

$('about').onclick = () => $('details').showModal();
$('previous').onclick = () => showShot(current - 1);
$('next').onclick = () => showShot(current + 1);
frame.onkeydown = e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    showShot(current + (e.key === 'ArrowLeft' ? -1 : 1));
  }
};
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  };
}

// Only request the film after the visitor presses play. Release URLs redirect to
// temporary download URLs, so always start from the permanent GitHub link.
function playFrom(first = 0) {
  if (frame.open) frame.close();
  cinema.showModal();
  $('status').textContent = 'Loading film…';
  film.poster = imagePath(first ? current : 2);
  film.src = $('hd').href;
  film.currentTime = first / 60;
  film.play().catch(error => {
    if (error.name === 'AbortError' || !cinema.open) return;
    $('status').textContent = error.name === 'NotAllowedError' ? 'Press play in the video.' : 'Playback unavailable. Download the film to watch.';
  });
}
film.onplaying = () => $('status').textContent = 'Watershed  /  1080p';
film.onwaiting = () => $('status').textContent = 'Buffering…';
film.onerror = () => {
  if (film.hasAttribute('src')) $('status').textContent = 'Playback unavailable. Download the film to watch.';
};
cinema.onclose = () => {
  film.pause();
  film.removeAttribute('src');
  film.load();
};
$('play').onclick = e => { e.preventDefault(); playFrom(); };
$('jump').onclick = () => playFrom(shots[current][1]);
