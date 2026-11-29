/* =========================================================
   KHÁM PHÁ VIỆT NAM – Song ngữ giao diện (29-11-2026)
   Ngôn ngữ theo bộ mẫu: TTV.ngonNgu() và sự kiện "ttv-ngon-ngu" (cổng báo cho góc trong khung).
   Mã trang chạy trước bộ mẫu (defer) nên lúc đầu đọc khoá "ttv-ngon-ngu" của bộ mẫu (chỉ đọc, không ghi).
   Ở English: mọi hướng dẫn, nút, phản hồi là tiếng Anh; câu chữ bài học (tên trạm, lời kể,
   Ghi nhớ, thẻ từ, câu đố, món ăn…) giữ tiếng Việt. Giọng Trâu Con vẫn đọc tiếng Việt.
   ========================================================= */
(function () {
  const KP = window.KP = window.KP || {};
  KP.nn = function () {
    if (window.TTV && TTV.ngonNgu) return TTV.ngonNgu() === 'en' ? 'en' : 'vi';
    try { return localStorage.getItem('ttv-ngon-ngu') === 'en' ? 'en' : 'vi'; } catch (e) { return 'vi'; }
  };
  KP.en = () => KP.nn() === 'en';
  KP.T = (vi, en) => KP.en() ? en : vi;

  /* Câu cố định của Trâu Con (KP.PH) – bản tiếng Anh để HIỆN chữ; giọng đọc vẫn là tiếng Việt */
  KP.PE = {
    welcome: 'Hello! I am Trâu Con. Let’s travel from Lũng Cú Flag Tower to Cà Mau Cape together!',
    praise: ['Correct!', 'Great job!', 'Wonderful!', 'Exactly!', 'Well done!'],
    tryAgain: 'Not quite, try again!',
    videoHint: 'Watch the film with Trâu Con!',
    recap: 'Remember:',
    keysHint: 'These are the things to remember. Tap each card to listen!',
    cardsHint: 'Tap each card to listen, then read it aloud with Trâu Con!',
    factHint: 'Tap the “Did you know?” card to open the secret!',
    answerIs: 'The right answer is:',
    hintIs: 'Hint:',
    quizPass: 'Wonderful! A gold star is waiting for you.',
    quizFail: 'Almost! Let’s look at “Remember” again and play once more!',
    starNew: 'Hooray! You earned a gold star!',
    starAgain: 'You already have the gold star for this stop!',
    newBadge: 'You also earned a new badge!',
    finale: 'Hooray! You travelled all the way from Lũng Cú to Cà Mau and became a Young Explorer of Vietnam!',
    whichWord: 'Which word matches this picture?',
    dir: { B: 'North', 'Đ': 'East', N: 'South', T: 'West' },
    orderWrong: 'Not the right order. What comes next?',
    matchHint: 'Tap a street name, then tap what that street sells!',
    findWho: 'Help me find:',
    foundIt: 'Found it!',
    caveGo: 'Row into the cave with the word:',
    duneGo: 'Slide down the dune with the word:',
    notThis: 'Not this one. This word is:',
    torchFind: 'Shine the torch to find:',
    sunTap: 'Tap the sun to hold the hat up to the light!',
    nonReveal: 'Wow! Inside the hat there is Thiên Mụ Pagoda and a folk verse:',
    verseHint: 'Tap the words in the right order of the folk verse!',
    lantern: 'Light the lantern',
    lanternIs: 'This is the lantern',
    boatsHint: 'Float the boats for the Khao lề festival!',
    turtlesHint: 'Help the baby turtles get back to the sea!',
    mapHint: 'Hint: tap the yellow circle!',
    sunrise: 'Tap the sun to welcome the sunrise!',
    sunriseDone: 'The sun is up! Mũi Đôi sees the earliest sunrise in Vietnam.',
    countAsk: 'How many are there? Tap each one to count!',
    countIs: 'There are',
    sentenceHint: 'Tap the words in the right order to make the sentence!',
    simonListen: 'Listen to Trâu Con play!',
    simonYou: 'Your turn! Play it back the same way.',
    simonWrong: 'Not quite, listen again!',
    collectWrong: 'Not this one!',
    payNow: 'Please pay!',
    payOk: 'You paid the right amount. Thank you!',
    payMore: 'That’s too much! Take some back.',
    payLess: 'Not enough money yet.',
    bheoAsk: 'Which boat sells',
    bheoThis: 'This boat sells',
    plantStart: 'Tap the mud to plant mangrove trees!',
    plantFlag: 'The mangrove forest is green! Tap the tip of the land to plant the flag!',
    plantDone: 'We planted the flag at Cà Mau Cape, the southernmost point of our country!'
  };

  /* Tên gọi giao diện của trò chơi theo trạm (tên trò, câu mở đầu thứ tự, lời chúc xong) */
  KP.GAME_EN = {
    'lung-cu': ['Raise the flag to the top', 'The flag is flying at the top of the pole!'],
    'ban-gioc': ['Counting at Bản Giốc Waterfall', 'You count really well!'],
    'ba-be': ['Retell the legend of Ba Bể Lake', 'You retold the story beautifully!', 'How does the story begin?'],
    'sa-pa': ['Grow rice on the terraced fields', 'The terraced fields are golden with ripe rice!', 'How does rice grow? Choose the first step!'],
    'a-pa-chai': ['Trâu Con’s compass', 'You know the four directions: East, West, South, North!'],
    'moc-chau': ['A day at the Mộc Châu farm', 'You helped the Mộc Châu farm so well!'],
    'den-hung': ['Wrap a bánh chưng', 'The bánh chưng is wrapped and smells great!', 'Wrapping bánh chưng: where do we start?'],
    'ha-noi': ['Walk the 36 old streets', 'You visited all the Hàng streets!'],
    'van-mieu': ['Manners first, then knowledge', 'You remember our ancestors’ teaching: Tiên học lễ, hậu học văn!'],
    'ha-long': ['Hide and seek in Hạ Long Bay', 'You found all your friends in Hạ Long Bay!'],
    'trang-an': ['Row the boat through the caves', 'The boat has passed all the caves of Tràng An!'],
    'thanh-nha-ho': ['Stack stones to build the citadel', 'The stone citadel wall is finished!'],
    'phong-nha': ['Shine a torch in the cave', 'You lit up the whole cave!'],
    'hue': ['The secret of the poem hat', 'You found the secret of the poem hat!'],
    'da-nang': ['Wake the golden dragon', 'The golden dragon is breathing fire!'],
    'hoi-an': ['Light the lanterns of Hội An', 'Hội An old town is glowing with lanterns!'],
    'my-son': ['Build a Cham tower', 'The Cham tower is finished!', 'Which part do we build first?'],
    'ly-son': ['Float the Khao lề boats', 'The boats have sailed away, carrying our love and memories!'],
    'hoang-sa': ['Find Hoàng Sa on the map', 'You found the Hoàng Sa archipelago – Vietnam’s “Golden Sand Bank”!'],
    'ghenh-da-dia': ['Find shapes on the rocky beach', 'You are great at recognising shapes!'],
    'mui-doi': ['Welcome the sunrise, count the fish', 'You count really well!'],
    'truong-sa': ['Send a letter to the soldiers', 'The letter reached the soldiers, and the square beach-almond tree has grown!'],
    'buon-ma-thuot': ['Play the gongs', 'The sound of the gongs echoes across the Central Highlands!'],
    'da-lat': ['Walk the flower gardens of Đà Lạt', 'Trâu Con’s basket is full of flowers and strawberries!'],
    'mui-ne': ['Sand-slide down the dunes', 'You are a great sand-slider!'],
    'tp-hcm': ['Shopping at Bến Thành Market', 'Trâu Con did the shopping at Bến Thành Market so well!'],
    'con-dao': ['Bring the baby turtles to the sea', 'The baby turtles are safely back in the sea!'],
    'ben-tre': ['Make coconut candy', 'A batch of sweet coconut candy is ready!', 'Making coconut candy: what is the first step?'],
    'cai-rang': ['Read the “cây bẹo” pole, guess what the boat sells', 'You can read a “cây bẹo” like people in the Mekong Delta!'],
    'phu-quoc': ['Find the pearls', 'You found the pearls and your sea friends!'],
    'dat-mui': ['Plant mangroves, raise the flag at Cà Mau Cape', 'The journey from Lũng Cú to Cà Mau has reached the finish!']
  };
  KP.CHANG_EN = { 1: 'Northern mountains', 2: 'Red River Delta', 3: 'North Central Coast', 4: 'Central coast & islands', 5: 'Central Highlands & South Central Coast', 6: 'Southern region & Cà Mau Cape' };
  KP.BADGE_EN = {
    cuc: ['4 extreme points', 'Reach the northernmost, westernmost, easternmost and southernmost points'],
    'bien-dao': ['Our seas and islands', 'Visit the Hoàng Sa and Trường Sa archipelagos'],
    hoc: ['Roots of learning', 'Study at the Temple of Literature (Văn Miếu – Quốc Tử Giám)']
  };
  KP.STEP_EN = { video: 'Video', keys: 'Remember', cards: 'Word cards', game: 'Game', food: 'Food & more', quiz: 'Quiz', star: 'Get star' };

  /* Chữ hiện trong trò chơi (mkHead/mkMsg) ở English: thay các câu cố định của Trâu Con bằng bản
     tiếng Anh; từ cần học (tiếng Việt) giữ nguyên. Giọng đọc không đổi. */
  let BANG = null;
  function bang() {
    if (BANG) return BANG;
    const PH = KP.PH || {}, PE = KP.PE, cap = [];
    Object.keys(PE).forEach(k => {
      const a = PH[k], b = PE[k];
      if (Array.isArray(a) && Array.isArray(b)) a.forEach((x, i) => cap.push([x, b[i]]));
      else if (typeof a === 'string' && typeof b === 'string') cap.push([a, b]);
    });
    (window.STOPS || []).forEach(s => {
      const g = s.game || {}, e = KP.GAME_EN[s.id]; if (!e) return;
      if (g.doneMsg) cap.push([g.doneMsg, e[1]]);
      if (g.prompt && e[2]) cap.push([g.prompt, e[2]]);
    });
    cap.push(['Chữ "', 'Word "'], ['Còn thiếu ', 'Still missing '],
      ['Chạm vào hướng Bắc', 'Tap the direction “Bắc”'], ['Chạm vào hướng Tây', 'Tap the direction “Tây”'],
      ['Chạm vào hướng Nam', 'Tap the direction “Nam”'], ['Chạm vào hướng Đông', 'Tap the direction “Đông”'],
      ['Mặt trời mọc ở hướng nào?', 'Which direction does the sun rise in?'], ['Mặt trời lặn ở hướng nào?', 'Which direction does the sun set in?'],
      ['A Pa Chải ở phía nào của Việt Nam?', 'Which side of Vietnam is A Pa Chải on?'],
      ['Hái 5 búp chè', 'Pick 5 tea buds (búp chè)'], ['Tìm tất cả các bạn bò sữa', 'Find all the dairy cows (bò sữa)'],
      ['Chạm vào tất cả bông hoa mận trắng', 'Tap all the white plum blossoms (hoa mận trắng)'],
      ['Chạm vào thành phố Đà Nẵng', 'Tap the city of Đà Nẵng'], ['Chạm vào quần đảo Hoàng Sa', 'Tap the Hoàng Sa archipelago'],
      ['Chạm vào Thủ đô Hà Nội', 'Tap the capital, Hà Nội'], ['Chạm vào tất cả hình sáu cạnh', 'Tap all the hexagons (hình sáu cạnh)'],
      ['Chạm vào tất cả hình tròn', 'Tap all the circles (hình tròn)'], ['Nhặt 4 vỏ ốc', 'Pick up 4 shells (vỏ ốc)'],
      ['Hái 5 quả dâu tây', 'Pick 5 strawberries (dâu tây)'], ['Chạm vào tất cả bông hoa màu vàng', 'Tap all the yellow flowers (hoa màu vàng)'],
      ['Chạm vào tất cả cây thông', 'Tap all the pine trees (cây thông)']);
    BANG = cap.filter(x => x[0] && x[1]).sort((x, y) => y[0].length - x[0].length);
    return BANG;
  }
  KP.hien = function (t) {
    if (!t || !KP.en()) return t;
    let s = String(t);
    bang().forEach(([vi, en]) => { if (s.indexOf(vi) >= 0) s = s.split(vi).join(en); });
    return s;
  };

  /* Gọi ve() khi đổi ngôn ngữ (sự kiện của bộ mẫu) và khi bộ mẫu vừa sẵn sàng mà ngôn ngữ khác lúc vẽ */
  KP.ganNgonNgu = function () { const r = document.documentElement, m = KP.nn(); r.lang = m; r.setAttribute('data-kp-nn', m); };
  KP.theoNgonNgu = function (ve) {
    let daVe = KP.nn();
    const lai = () => { KP.ganNgonNgu(); const m = KP.nn(); if (m !== daVe) { daVe = m; ve(); } };
    document.addEventListener('ttv-ngon-ngu', lai);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(lai, 0));
    window.addEventListener('load', lai);
  };
  /* Chữ tĩnh trong HTML: data-en="…" (chữ thuần) và data-en-aria-label / data-en-title */
  KP.quetTinh = function () {
    const en = KP.en();
    document.querySelectorAll('[data-en]').forEach(el => {
      if (el._vi == null) el._vi = el.textContent;
      el.textContent = en ? el.getAttribute('data-en') : el._vi;
    });
    ['aria-label', 'title', 'alt'].forEach(a => document.querySelectorAll('[data-en-' + a + ']').forEach(el => {
      el._viTt = el._viTt || {};
      if (el._viTt[a] == null) el._viTt[a] = el.getAttribute(a) || '';
      el.setAttribute(a, en ? el.getAttribute('data-en-' + a) : el._viTt[a]);
    }));
  };
  KP.ganNgonNgu();
})();
