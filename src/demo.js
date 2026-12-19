// Original travel-note illustration, rendered locally to make three genuine scrolling screenshots.
function makeSample(cn = false) {
  const T = (en, zh) => (cn ? zh : en),
    dark = '#172642',
    ink = '#38536b',
    paper = '#fffdf8';
  function sheet(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }
  const story = sheet(600, 1710);
  let c = story.getContext('2d');
  function rect(x, y, w, h, color, r = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function word(text, x, y, sz, color = dark, bold = 500, serif = false) {
    c.fillStyle = color;
    c.font = bold + ' ' + sz + 'px ' + (serif ? 'Georgia,serif' : 'Arial, sans-serif');
    c.fillText(text, x, y);
  }
  function poly(coords, color) {
    c.fillStyle = color;
    c.beginPath();
    coords.forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
    c.fill();
  }
  function dot(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function scene(y, night = false) {
    c.save();
    c.translate(32, y);
    c.beginPath();
    c.roundRect(0, 0, 536, 284, 22);
    c.clip();
    const sky = c.createLinearGradient(0, 0, 0, 200);
    sky.addColorStop(0, night ? '#565ba2' : '#82cde0');
    sky.addColorStop(1, night ? '#fc997c' : '#ffebbd');
    rect(0, 0, 536, 284, sky);
    dot(night ? 350 : 156, 84, 53, night ? '#ffe2a4' : '#ff6444');
    for (let i = 0; i < 9; i++)
      rect((i * 141 + 9) % 500, 24 + ((i * 71) % 113), 38 + i * 9, 5, '#ffffff69', 5);
    poly(
      [
        [0, 180],
        [125, 130],
        [213, 114],
        [305, 44],
        [346, 44],
        [425, 113],
        [536, 157],
        [536, 230],
        [0, 230],
      ],
      night ? '#514986' : '#3983a9',
    );
    poly(
      [
        [235, 98],
        [305, 44],
        [346, 44],
        [404, 95],
        [351, 71],
        [359, 90],
        [318, 65],
        [284, 99],
        [298, 74],
      ],
      '#fffbef',
    );
    poly(
      [
        [95, 195],
        [311, 67],
        [286, 120],
        [310, 108],
        [246, 174],
      ],
      '#fff5d02a',
    );
    poly(
      [
        [0, 135],
        [70, 152],
        [110, 145],
        [260, 194],
        [352, 179],
        [494, 150],
        [536, 154],
        [536, 275],
        [0, 275],
      ],
      '#165671',
    );
    rect(0, 198, 536, 90, night ? '#415080' : '#5ba9bd');
    for (let i = 0; i < 70; i++)
      rect((i * 83) % 536, 198 + ((i * 53) % 85), 19 + ((i * 11) % 57), 2, i % 4 ? '#ffedd355' : '#0f436642');
    for (let i = 0; i < 26; i++) {
      const x = (i * 163) % 520,
        high = 18 + ((i * 47) % 41);
      rect(x, 197 - high, 29, high, night ? '#283755' : '#fce6c3');
      poly(
        [
          [x - 4, 197 - high],
          [x + 14, 185 - high],
          [x + 34, 197 - high],
        ],
        i % 2 ? '#d35c4c' : dark,
      );
      for (let u = 3; u < 27; u += 10) rect(x + u, 202 - high, 6, 8, night ? '#ffcd72' : '#245176');
    }
    for (const x of [3, 54, 489, 531]) {
      const h = 78 + ((x * 13) % 115);
      rect(x, 268 - h, 5, h, dark);
      for (let j = 0; j < 6; j++) {
        const t = 268 - h + (j * h) / 8,
          r = 18 + 5 * j;
        poly(
          [
            [x, t - 13],
            [x - r, t + 32],
            [x + r, t + 32],
          ],
          j % 2 ? dark : '#163953',
        );
      }
    }
    poly(
      [
        [0, 242],
        [90, 260],
        [189, 268],
        [289, 282],
        [380, 251],
        [536, 224],
        [536, 304],
        [0, 304],
      ],
      dark,
    );
    if (!night) {
      rect(74, 212, 324, 44, '#f65936', 9);
      rect(74, 237, 324, 5, '#ffeaca');
      for (let u = 83; u < 383; u += 29) rect(u, 217, 22, 16, '#fff6cc', 3);
      rect(65, 256, 348, 7, dark);
    } else {
      for (let i = 0; i < 16; i++) dot(71 + i * 27, 237 + Math.sin(i * 0.35) * 14, 5, '#ffd687');
    }
    c.restore();
  }
  rect(0, 0, 600, 1710, paper);
  word(T('WEEKEND   /   JAPAN', '周末出走    /    日本'), 34, 51, 20, '#db522e', 700);
  word(T('A day by Mt. Fuji', '富士山的一天'), 30, 119, 60, dark, 700, true);
  word(T('Three stops, one easy train ride.', '坐一趟慢车，沿途停三站。'), 34, 166, 27, ink);
  scene(194);
  const stops = [
    [
      532,
      '08:15',
      T('Take the lakeside line', '湖畔列车'),
      T('Board at the east gate. Sit on the', '从东门进站，选右边靠窗的座位，'),
      T('right for a view of the mountain.', '一路看着富士山靠近。'),
    ],
    [
      739,
      '11:30',
      T('Lunch in the old town', '老街午餐'),
      T('Walk past the tiny blue bakery.', '经过蓝色面包店，往前再走两家，'),
      T('The noodle shop is two doors down.', '就是那间手打面馆。'),
    ],
    [
      950,
      '17:40',
      T('Catch the last light', '看一场日落'),
      T('Head down to the water before dusk.', '傍晚前来到湖边，看看落日，'),
      T('Watch the lights come on over the bay.', '等对岸的灯一盏一盏亮起。'),
    ],
  ];
  for (const [y, time, title, a, b] of stops) {
    rect(32, y, 101, 46, '#ffd5bc', 13);
    word(time, 44, y + 33, 27, '#91391f', 700);
    word(title, 153, y + 34, 33, dark, 700);
    word(a, 35, y + 94, 26, ink);
    word(b, 35, y + 132, 26, ink);
    rect(33, y + 163, 531, 2, '#dbddd6');
  }
  scene(1151, true);
  rect(32, 1475, 536, 152, '#e4f2ed', 18);
  word(T('A NOTE FOR THE TRIP', '出行贴士'), 55, 1523, 21, '#166354', 700);
  word(T('Keep the return ticket handy.', '把返程车票放在随手可取的位置。'), 55, 1573, 28, dark, 600);
  word(T('Field notes     /     No. 08', '旅行手账    /    第 08 期'), 35, 1680, 22, ink);
  return [0, 486, 1008].map((off) => {
    const canvas = sheet(600, 840);
    c = canvas.getContext('2d');
    c.drawImage(story, 0, off, 600, 702, 0, 76, 600, 702);
    rect(0, 0, 600, 76, dark);
    word('‹', 28, 55, 52, 'white');
    word('FIELD NOTES', 195, 49, 29, 'white', 800);
    word('•••', 520, 47, 26, 'white');
    rect(0, 778, 600, 62, paper);
    rect(0, 778, 600, 2, '#c9ced1');
    word('♡   ' + T('Save', '收藏'), 33, 819, 25, ink, 700);
    word(T('Share  ↗', '分享  ↗'), 461, 819, 24, ink, 700);
    return canvas;
  });
}
