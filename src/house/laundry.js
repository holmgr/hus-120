import { mirror } from '../rendering/reflections.js';
import { PI } from './site.js';
import { M, picture, material, ceramic } from '../rendering/materials.js';
import { group, box, ball, ring, turn, disc, plane, rod, shade } from '../rendering/geometry.js';

// The schedule names the manufacturer but leaves machine numbers open.
// Separate Swedish controls for the dryer and washing machine.
function fascia(dry) {
  const film = picture(
    dry ? 'dryer' : 'washer',
    (g, w, h) => {
      g.fillStyle = '#f6f7f5';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9cccb';
      g.lineWidth = 2;
      g.strokeRect(0, 0, w, h);
      const text = (s, x, y, px = 10, align = 'left', strong = false, ink = '#2e3031') => {
        g.textAlign = align;
        g.fillStyle = ink;
        g.font = (strong ? 'bold ' : '') + px + 'px Arial, sans-serif';
        g.fillText(s, x, y);
      };
      text('SIEMENS', 34, 53, 22, 'left', true);
      text(dry ? 'iSensoric   /   8 kg' : 'iSensoric   /   8 kg   1400', 35, 78, 11);
      const cycles = dry
        ? [
            'Bomull',
            'Syntet',
            'Mix',
            'Handdukar',
            'Skjortor',
            'Fintvätt',
            'Yllefinish',
            'Dun',
            'Outdoor',
            'Tidsprogram',
          ]
        : [
            'Bomull',
            'Eco 40–60',
            'Syntet',
            'Mix',
            'Fintvätt',
            'Ylle',
            'Sköljning',
            'Centrifugering',
            'Outdoor',
            'Supersnabb',
          ];
      text('Av', 424, 22, 10, 'center', true);
      for (let i = 0; i < 10; i++) {
        const l = i >= 5,
          sign = l ? -1 : 1,
          ang = 0.67 + (i % 5) * 0.443;
        const x = 424 + sign * 86 * Math.sin(ang),
          y = 106 - 86 * Math.cos(ang);
        g.fillStyle = '#535455';
        g.fillRect(x - 1, y - 1, 2.4, 2.4);
        text(cycles[i], x + sign * 6, y + 3, 10, l ? 'right' : 'left');
      }
      const ink = g.createLinearGradient(590, 61, 936, 139);
      ink.addColorStop(0, '#2c3031');
      ink.addColorStop(1, '#111414');
      g.fillStyle = ink;
      g.beginPath();
      g.roundRect(594, 17, 408, 171, 8);
      g.fill();
      g.fillStyle = '#444b4c';
      g.fillRect(611, 127, 374, 1.3);
      const options = dry
        ? ['Torrhetsgrad', 'Skrynkelfritt', 'Skonsam', 'Färdig om']
        : ['Temp. °C', 'Varv/min', 'Speed', 'Färdig om'];
      for (let i = 0; i < 4; i++) {
        const x = 655 + 92 * i;
        text(options[i], x, 155, 11, 'center', false, '#d7dcdb');
        g.fillStyle = '#959a9b';
        g.fillRect(x - 5, 165, 10, 1.8);
      }
      text('−        +', 947, 86, 20, 'center', false, '#b3baba');
      for (let i = 0; i < 3; i++) {
        const x = 655 + 88 * i;
        g.lineWidth = 1.6;
        g.strokeStyle = '#6d7476';
        g.beginPath();
        g.moveTo(x - 9, 63);
        g.lineTo(x - 7, 75);
        g.lineTo(x + 7, 75);
        g.lineTo(x + 9, 63);
        g.stroke();
        g.fillStyle = '#515759';
        g.fillRect(x - 11, 91, 22, 2);
      }
      text('▶ Ⅱ', 1053, 94, 19, 'center');
      text('Start / Paus', 1053, 119, 11, 'center');
    },
    1100,
    206,
  );
  film.roughness = 0.32;
  return film;
}

const front = (g, m, x, y, z, r, h, n = 36) => {
  const o = disc(g, m, x, y, z, r, h, n);
  o.rotation.x = PI / 2;
  return o;
};
function profile(g, mat, points) {
  const face = turn(g, mat, 0, 0, 0, points, 64);
  face.rotation.x = PI / 2;
  return face;
}

function porthole(g, dry) {
  const q = group(g, 0, 0.423, 0.614);
  const lip = dry ? 0.223 : 0.218;
  const rubber = material('seal-rubber', { color: '#424445', roughness: 0.673 });
  // Dark recessed drum, gasket, thin stainless rim and bowed smoked glass.
  front(q, M.blackMetal, 0, 0, 0.001, lip, 0.006, 64);
  profile(q, M.brushed, [
    [lip - 0.002, 0.002],
    [lip, 0.006],
    [lip - 0.001, 0.014],
    [0.216, 0.024],
    [0.212, 0.027],
    [0.201, 0.029],
    [0.196, 0.024],
  ]);
  profile(q, ceramic(dry ? '#eeeede' : '#f8f8f6'), [
    [0.214, 0.018],
    [0.213, 0.034],
    [0.212, 0.041],
    [0.208, 0.046],
    [0.197, 0.05],
    [0.181, 0.05],
    [0.175, 0.046],
    [0.172, 0.043],
  ]);
  profile(q, M.smoked, [
    [0.184, 0.049],
    [0.182, 0.051],
    [0.177, 0.053],
    [0.166, 0.053],
    [0.157, 0.049],
    [0.15, 0.038],
    [0.147, 0.016],
  ]);
  profile(q, rubber, [
    [0.152, 0.018],
    [0.149, 0.028],
    [0.145, 0.037],
    [0.141, 0.036],
    [0.132, 0.026],
    [0.126, 0.013],
  ]);
  profile(q, M.steel, [
    [0.14, 0.017],
    [0.138, 0.022],
    [0.125, 0.025],
    [0.112, 0.024],
    [0.082, 0.014],
    [0, 0.008],
  ]);
  front(q, M.blackMetal, 0, 0, 0.016, 0.119, 0.005, 60);
  for (let i = 0; i < 4; i++) {
    const a = PI * (i * 0.5 + 0.2);
    const paddle = box(
      q,
      M.brushed,
      0.09 * Math.cos(a),
      0.09 * Math.sin(a),
      0.021,
      0.052,
      0.017,
      0.007,
      0.003,
    );
    paddle.rotation.z = a;
  }
  // These perforations are behind real transparent geometry.
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < j * 7 + 15; i++) {
      const a = ((i + 0.5 * (j % 2)) * PI * 2) / (j * 7 + 15),
        r = 0.033 + j * 0.022;
      front(q, '#070a09', Math.cos(a) * r, Math.sin(a) * r, 0.019, 0.0031, 0.0017, 7);
    }
  const lens = material('glaze-laundry-' + dry, {
    color: '#12181b',
    transparent: true,
    opacity: dry ? 0.73 : 0.64,
    roughness: 0.125,
    metalness: 0.28,
    depthWrite: false,
  });
  // Use a common tint, with an extra inner dark bezel on the dryer.
  profile(q, lens, [
    [0.152, 0.046],
    [0.149, 0.051],
    [0.142, 0.055],
    [0.107, 0.06],
    [0.074, 0.063],
    [0, 0.065],
  ]);
  mirror(q, 0, 0, 0.0655, 0.295, 0.295, 'laundry');
  if (dry) ring(q, M.blackMetal, 0, 0, 0.053, 0.155, 0.0068, true, 56);
  ring(q, M.chrome, 0, 0, 0.051, 0.182, 0.0018, true, 56);
  const notch = group(q, dry ? -0.197 : 0.197, 0, 0.051);
  ball(notch, M.brushed, 0, 0, -0.002, 0.012, 0.06, 0.003, 18);
  ball(notch, '#474949', 0, 0, -0.0017, 0.008, 0.052, 0.0033, 16);
}

export function laundryPair(g) {
  for (const [x, dry] of [
    [0.438, true],
    [1.058, false],
  ]) {
    const p = group(g, x, 0, 5.189);
    const shell = ceramic('#f6f7f4');
    box(p, M.base, 0, 0.452, 0.284, 0.584, 0.86, 0.585, 0.014);
    box(p, '#c7c9c7', 0, 0.431, 0.58, 0.58, 0.795, 0.041, 0.01);
    box(p, shell, 0, 0.423, 0.596, 0.58, 0.786, 0.031, 0.009);
    box(p, shell, 0, 0.863, 0.3, 0.594, 0.039, 0.638, 0.006);
    box(p, M.base, 0, 0.752, 0.615, 0.579, 0.164, 0.024, 0.004);
    box(p, shell, 0, 0.751, 0.622, 0.577, 0.157, 0.021, 0.005);
    plane(p, fascia(dry), 0, 0.759, 0.6335, 0.567, 0.115);
    // Concentrically turned program knob, with a single pointer at off.
    const cx = -0.065;
    front(p, M.blackMetal, cx, 0.759, 0.636, 0.046, 0.006, 44);
    front(p, M.chrome, cx, 0.759, 0.651, 0.044, 0.026, 48);
    front(p, M.brushed, cx, 0.759, 0.666, 0.042, 0.005, 48);
    front(p, shell, cx, 0.759, 0.669, 0.038, 0.002, 48);
    box(p, '#383d3f', cx, 0.792, 0.671, 0.0022, 0.011, 0.002, 0.001);
    box(p, '#a5a9a9', -0.166, 0.76, 0.634, 0.0018, 0.153, 0.0017);
    box(p, '#727778', -0.227, 0.702, 0.635, 0.1, 0.01, 0.004, 0.002);
    box(p, shell, -0.227, 0.709, 0.639, 0.106, 0.011, 0.014, 0.004);
    for (const j of [-1, 1]) box(p, M.blackMetal, 0.207 * j, 0.022, 0.429, 0.073, 0.035, 0.108, 0.008);
    box(p, '#a6aaac', 0, 0.067, 0.612, 0.546, 0.003, 0.003);
    if (dry) {
      box(p, M.base, 0, 0.125, 0.617, 0.54, 0.087, 0.013, 0.005);
      for (let j = 0; j < 7; j++)
        box(p, '#b7babc', 0.164, 0.097 + j * 0.0092, 0.624, 0.161, 0.003, 0.003, 0.001);
      box(p, shell, -0.089, 0.125, 0.62, 0.307, 0.077, 0.012, 0.003);
      box(p, '#898d90', -0.086, 0.154, 0.627, 0.114, 0.003, 0.001);
    } else {
      front(p, '#8e9494', 0.191, 0.125, 0.612, 0.052, 0.002);
      front(p, shell, 0.191, 0.125, 0.614, 0.05, 0.004);
      rod(p, M.brushed, [0.179, 0.166, 0.616], [0.202, 0.166, 0.616], 0.002);
    }
    porthole(p, dry);
    shade(p, 0, 0.312, 0.696, 0.818, 0.013, 0.32);
  }
}
