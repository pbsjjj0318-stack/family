/* ============================================================
   TERRA MYTHOS · 도감 일러스트 (SVG 실루엣 문장)
   - 외부 이미지 없이 몬스터 종류별 SVG 문장(sigil)을 그린다.
   - 발견하면 나라 강조색 그라데이션으로, 미발견이면 어두운 실루엣으로 보인다.
   ============================================================ */
(function () {
  var uid = 0;

  var SHAPES = {
    horned: function () {
      return '<path d="M78 80 C60 66 56 40 68 28 C72 46 82 58 94 68 Z"/>' +
        '<path d="M122 80 C140 66 144 40 132 28 C128 46 118 58 106 68 Z"/>' +
        '<ellipse cx="100" cy="96" rx="33" ry="35"/>' +
        '<path d="M46 180 C48 142 68 126 100 126 C132 126 152 142 154 180 Z"/>' +
        '<path class="cut" d="M80 88 Q88 82 96 88 Q88 94 80 88 Z"/>' +
        '<path class="cut" d="M104 88 Q112 82 120 88 Q112 94 104 88 Z"/>' +
        '<path class="cut" d="M86 110 Q100 120 114 110 Q100 114 86 110 Z"/>' +
        '<path class="cut" d="M90 113 L92 121 L96 114 Z"/>' +
        '<path class="cut" d="M110 113 L108 121 L104 114 Z"/>';
    },

    haetae: function () {
      return '<path d="M60 134 C40 128 32 112 40 98 C46 112 56 120 68 122 Z"/>' +
        '<path d="M58 172 C54 146 64 126 86 120 L130 120 C148 128 152 150 148 172 L130 172 L126 148 L98 148 L94 172 Z"/>' +
        '<circle cx="128" cy="98" r="36"/>' +
        '<circle cx="146" cy="70" r="13"/><circle cx="118" cy="76" r="12"/>' +
        '<circle cx="140" cy="104" r="24"/>' +
        '<path d="M146 82 C148 62 158 50 172 46 C164 60 160 72 158 86 Z"/>' +
        '<path class="cut" d="M146 96 Q151 92 156 96 Q151 100 146 96 Z"/>' +
        '<path class="cut" d="M156 114 L166 114 L160 121 Z"/>';
    },

    fox: function () {
      return '<path d="M110 126 C150 122 178 94 168 54 C160 84 142 100 116 110 Z"/>' +
        '<path d="M112 134 C160 140 190 122 188 88 C174 112 150 118 114 122 Z"/>' +
        '<path d="M104 118 C132 98 142 64 128 34 C130 64 118 90 98 108 Z"/>' +
        '<path d="M62 172 C56 142 68 116 90 110 C112 106 128 120 130 148 L128 172 Z"/>' +
        '<ellipse cx="86" cy="92" rx="26" ry="23"/>' +
        '<path d="M64 84 C58 64 62 50 72 44 C74 58 80 68 88 74 Z"/>' +
        '<path d="M108 84 C114 64 110 50 100 44 C98 58 92 68 84 74 Z"/>' +
        '<path d="M62 96 C50 98 42 104 46 110 C52 114 62 110 70 104 Z"/>' +
        '<circle class="cut" cx="84" cy="90" r="3.2"/>' +
        '<circle class="cut" cx="47" cy="106" r="2.2"/>';
    },

    serpent: function (id) {
      return '<path d="M44 170 C38 136 72 118 100 130 C128 142 156 128 150 102 C144 80 118 78 106 94 C98 106 106 120 120 120 C136 120 144 106 144 88" fill="none" stroke="url(#' + id + ')" stroke-width="15" stroke-linecap="round"/>' +
        '<ellipse cx="140" cy="68" rx="22" ry="15" transform="rotate(-14 140 68)"/>' +
        '<path d="M160 64 C170 60 176 56 180 48 M160 70 C170 72 178 72 184 68" fill="none" stroke="url(#' + id + ')" stroke-width="3.5" stroke-linecap="round"/>' +
        '<circle class="cut" cx="146" cy="64" r="3.2"/>';
    },

    hydra: function (id) {
      var necks = [[112, 100, 70, 88], [124, 86, 96, 64], [136, 86, 132, 58], [150, 110, 172, 96]];
      var s = '<path d="M50 170 C58 142 92 132 118 146 C140 158 154 146 150 126" fill="none" stroke="url(#' + id + ')" stroke-width="20" stroke-linecap="round"/>';
      necks.forEach(function (n) {
        s += '<path d="M' + (n[0] - 4) + ' 142 C' + (n[0] + 2) + ' ' + (n[1] + 14) + ' ' + ((n[0] + n[2]) / 2) + ' ' + (n[1] + 4) + ' ' + n[2] + ' ' + n[3] + '" fill="none" stroke="url(#' + id + ')" stroke-width="10" stroke-linecap="round"/>';
      });
      necks.forEach(function (n) {
        s += '<circle cx="' + n[2] + '" cy="' + n[3] + '" r="11"/>' +
          '<circle class="cut" cx="' + (n[2] + 3) + '" cy="' + (n[3] - 3) + '" r="2.4"/>';
      });
      return s;
    },

    wall: function () {
      return '<path d="M46 110 C26 104 18 92 24 78 C32 90 42 94 54 96 Z"/>' +
        '<path d="M154 110 C174 104 182 92 176 78 C168 90 158 94 146 96 Z"/>' +
        '<rect x="46" y="70" width="108" height="104" rx="10"/>' +
        '<path class="cut" d="M46 102 H154 M46 130 H154 M46 158 H154 M82 70 V102 M120 102 V130 M72 130 V158 M124 130 V158" fill="none" stroke="#0b100e" stroke-width="3"/>' +
        '<circle class="cut" cx="80" cy="88" r="5.5"/><circle class="cut" cx="120" cy="88" r="5.5"/>';
    },

    dragon: function (id) {
      return '<path d="M32 156 C54 122 84 138 106 120 C128 102 106 82 88 96 C72 108 84 130 108 128 C142 124 158 100 164 76" fill="none" stroke="url(#' + id + ')" stroke-width="17" stroke-linecap="round"/>' +
        '<ellipse cx="168" cy="66" rx="21" ry="14" transform="rotate(-24 168 66)"/>' +
        '<path d="M160 56 C156 42 162 34 174 30 C168 40 168 48 172 58 Z"/>' +
        '<path d="M186 62 C194 60 198 54 200 48 M184 70 C192 72 198 70 202 66" fill="none" stroke="url(#' + id + ')" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M74 142 L66 160 L78 162 M62 160 L56 168 M128 128 L138 146 L150 144" fill="none" stroke="url(#' + id + ')" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle class="cut" cx="174" cy="62" r="3.5"/>';
    },

    qilin: function (id) {
      return '<path d="M136 66 L140 42 M140 50 L152 42 M140 42 L130 32 M146 58 L158 54" fill="none" stroke="url(#' + id + ')" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M56 128 C38 120 30 104 36 90 C44 104 54 112 66 116 Z"/>' +
        '<path d="M56 170 C54 146 62 130 82 124 L124 126 C140 134 144 150 140 170 L124 170 L120 148 L90 148 L86 170 Z"/>' +
        '<path d="M118 132 C124 110 130 94 140 82 L156 86 C148 100 142 116 138 136 Z"/>' +
        '<ellipse cx="148" cy="80" rx="20" ry="14"/>' +
        '<path d="M160 80 L172 76 L162 86 Z"/>' +
        '<circle class="cut" cx="152" cy="78" r="3"/>' +
        '<path class="cut" d="M70 168 H80 M126 168 H136" fill="none" stroke="#0b100e" stroke-width="4"/>';
    },

    phoenix: function () {
      var wing = '<path d="M96 92 C70 66 40 62 16 78 C42 82 58 96 78 110 C56 106 36 110 24 122 C52 122 74 120 96 114 Z"/>';
      return wing + '<g transform="translate(200 0) scale(-1 1)">' + wing + '</g>' +
        '<path d="M100 82 C88 96 86 120 96 138 C104 150 112 150 116 138 C124 120 118 96 100 82 Z"/>' +
        '<circle cx="106" cy="70" r="11"/>' +
        '<path d="M108 58 C112 44 124 38 136 36 C128 46 124 54 118 64 Z"/>' +
        '<path d="M116 68 L130 72 L118 76 Z"/>' +
        '<path d="M98 140 C84 158 70 172 50 182 C76 180 98 166 108 148 Z"/>' +
        '<path d="M106 142 C110 162 124 176 146 184 C128 168 120 154 118 140 Z"/>' +
        '<circle class="cut" cx="110" cy="68" r="2.4"/>';
    },

    kappa: function () {
      return '<ellipse cx="100" cy="128" rx="42" ry="36"/>' +
        '<path class="cut" d="M100 92 C84 108 80 132 86 158 M100 92 C116 108 120 132 114 158" fill="none" stroke="#0b100e" stroke-width="3"/>' +
        '<circle cx="100" cy="74" r="28"/>' +
        '<ellipse cx="100" cy="48" rx="17" ry="6"/>' +
        '<circle class="cut" cx="88" cy="74" r="4.2"/><circle class="cut" cx="112" cy="74" r="4.2"/>' +
        '<path class="cut" d="M94 84 Q100 92 106 84 Z"/>' +
        '<ellipse cx="70" cy="170" rx="18" ry="9"/><ellipse cx="130" cy="170" rx="18" ry="9"/>' +
        '<path d="M62 118 C44 126 36 140 38 152 C48 144 58 136 68 132 Z"/>' +
        '<path d="M138 118 C156 126 164 140 162 152 C152 144 142 136 132 132 Z"/>';
    },

    tengu: function () {
      var wing = '<path d="M100 100 C76 68 44 62 20 78 C44 84 62 98 82 114 Z"/>';
      return wing + '<g transform="translate(200 0) scale(-1 1)">' + wing + '</g>' +
        '<ellipse cx="100" cy="102" rx="30" ry="34"/>' +
        '<path d="M96 100 C72 100 52 106 40 118 C58 120 80 118 98 114 Z"/>' +
        '<path d="M74 74 C86 60 114 60 126 74 C112 68 88 68 74 74 Z"/>' +
        '<circle class="cut" cx="82" cy="90" r="4"/><circle class="cut" cx="112" cy="90" r="4"/>' +
        '<path class="cut" d="M86 122 Q100 132 114 122 Q100 126 86 122 Z"/>';
    },

    jackal: function () {
      return '<path d="M74 72 L66 32 C82 44 90 58 92 70 Z"/>' +
        '<path d="M110 70 L124 32 C126 48 122 64 114 78 Z"/>' +
        '<ellipse cx="95" cy="94" rx="28" ry="26"/>' +
        '<path d="M118 92 C136 92 150 100 158 110 C146 116 128 114 114 110 Z"/>' +
        '<path d="M76 108 L64 152 C54 162 46 170 44 182 L156 182 C152 162 138 148 122 112 Z"/>' +
        '<path class="cut" d="M72 134 L128 130 L130 140 L74 144 Z"/>' +
        '<circle class="cut" cx="106" cy="90" r="4"/>';
    },

    sphinx: function () {
      return '<path d="M44 170 C44 142 64 128 98 128 L142 128 C156 136 160 152 156 170 Z"/>' +
        '<path d="M40 170 C40 154 54 148 70 152 L74 170 Z"/>' +
        '<path d="M70 112 C70 78 84 60 104 60 C124 60 138 78 138 112 L130 126 L78 126 Z"/>' +
        '<circle cx="104" cy="90" r="21"/>' +
        '<path class="cut" d="M84 98 V122 M124 98 V122" fill="none" stroke="#0b100e" stroke-width="3"/>' +
        '<circle class="cut" cx="97" cy="88" r="3.4"/><circle class="cut" cx="111" cy="88" r="3.4"/>' +
        '<path class="cut" d="M98 102 Q104 106 110 102" fill="none" stroke="#0b100e" stroke-width="2.5"/>';
    },

    cat: function () {
      return '<path d="M66 172 C62 140 80 118 104 120 C128 122 138 146 134 172 Z"/>' +
        '<circle cx="100" cy="92" r="28"/>' +
        '<path d="M76 80 L72 48 L96 68 Z"/><path d="M124 80 L128 48 L104 68 Z"/>' +
        '<path d="M130 168 C156 166 168 146 158 126 C156 144 146 152 130 154 Z"/>' +
        '<path class="cut" d="M84 92 Q90 86 96 92 Q90 98 84 92 Z"/>' +
        '<path class="cut" d="M104 92 Q110 86 116 92 Q110 98 104 92 Z"/>' +
        '<path class="cut" d="M80 112 Q100 124 120 112" fill="none" stroke="#0b100e" stroke-width="4"/>';
    },

    falcon: function () {
      return '<circle cx="100" cy="44" r="16"/>' +
        '<path d="M74 80 C76 62 92 54 108 60 C92 62 82 70 76 84 Z"/>' +
        '<ellipse cx="96" cy="96" rx="30" ry="31"/>' +
        '<path d="M120 90 C136 92 148 102 152 118 C138 110 126 106 114 104 Z"/>' +
        '<path d="M66 124 L60 160 C54 168 46 176 40 182 L160 182 C150 164 130 152 118 122 Z"/>' +
        '<circle class="cut" cx="108" cy="92" r="4.5"/>';
    },

    mummy: function () {
      return '<path d="M100 22 L112 52 L128 54 L124 68 L76 68 L72 54 L88 52 Z"/>' +
        '<circle cx="100" cy="82" r="18"/>' +
        '<path d="M96 98 L94 116 L106 116 L104 98 Z"/>' +
        '<path d="M70 108 C64 136 62 158 60 182 L140 182 C138 158 136 136 130 108 Z"/>' +
        '<path class="cut" d="M70 126 L130 142 M130 126 L70 142" fill="none" stroke="#0b100e" stroke-width="5" stroke-linecap="round"/>' +
        '<circle class="cut" cx="93" cy="80" r="3"/><circle class="cut" cx="107" cy="80" r="3"/>';
    },

    set: function () {
      return '<path d="M68 78 L62 30 L84 36 L86 70 Z"/>' +
        '<path d="M132 78 L138 30 L116 36 L114 70 Z"/>' +
        '<ellipse cx="98" cy="96" rx="28" ry="24"/>' +
        '<path d="M118 88 C142 88 158 96 166 110 C150 114 130 112 114 106 Z"/>' +
        '<path d="M76 110 L64 152 C54 162 46 172 44 182 L156 182 C152 162 138 150 122 114 Z"/>' +
        '<circle class="cut" cx="108" cy="92" r="4"/>' +
        '<path class="cut" d="M144 108 L150 116 L154 109 Z"/>';
    },

    minotaur: function () {
      return '<path d="M72 86 C42 78 28 54 40 28 C44 56 58 68 80 72 Z"/>' +
        '<path d="M128 86 C158 78 172 54 160 28 C156 56 142 68 120 72 Z"/>' +
        '<path d="M66 84 C66 62 84 52 100 52 C116 52 134 62 134 84 L134 108 C134 128 118 140 100 140 C82 140 66 128 66 108 Z"/>' +
        '<ellipse cx="100" cy="122" rx="26" ry="16"/>' +
        '<circle class="cut" cx="90" cy="122" r="3.2"/><circle class="cut" cx="110" cy="122" r="3.2"/>' +
        '<circle class="cut" cx="82" cy="88" r="4.2"/><circle class="cut" cx="118" cy="88" r="4.2"/>' +
        '<path d="M40 182 C44 150 68 140 100 140 C132 140 156 150 160 182 Z"/>';
    },

    gorgon: function (id) {
      return '<g fill="none" stroke="url(#' + id + ')" stroke-width="9" stroke-linecap="round">' +
        '<path d="M70 84 C52 66 48 46 60 36 C66 50 76 62 86 74"/>' +
        '<path d="M86 70 C80 46 90 28 104 22 C104 40 104 54 108 68"/>' +
        '<path d="M116 74 C132 56 148 48 162 52 C150 62 140 76 134 88"/>' +
        '<path d="M64 104 C44 100 28 108 22 122 C38 116 54 114 68 116"/>' +
        '<path d="M134 106 C154 108 168 118 172 132 C156 126 142 122 130 120"/>' +
        '</g>' +
        '<path d="M70 92 C70 70 84 60 100 60 C116 60 130 70 130 92 L128 114 C124 132 112 142 100 142 C88 142 76 132 72 114 Z"/>' +
        '<ellipse class="cut" cx="86" cy="96" rx="6" ry="4"/><ellipse class="cut" cx="114" cy="96" rx="6" ry="4"/>' +
        '<path class="cut" d="M90 120 Q100 126 110 120" fill="none" stroke="#0b100e" stroke-width="3"/>';
    },

    centaur: function (id) {
      return '<ellipse cx="88" cy="140" rx="46" ry="22"/>' +
        '<rect x="48" y="150" width="13" height="30" rx="6"/>' +
        '<rect x="78" y="150" width="13" height="30" rx="6"/>' +
        '<rect x="106" y="150" width="13" height="30" rx="6"/>' +
        '<rect x="128" y="148" width="13" height="32" rx="6"/>' +
        '<path d="M132 132 C152 130 164 142 160 162 C150 148 142 146 132 146 Z"/>' +
        '<path d="M90 128 C86 106 92 88 102 76 L122 78 C128 94 124 116 120 130 Z"/>' +
        '<circle cx="112" cy="60" r="15"/>' +
        '<path d="M118 78 C136 82 146 94 148 108" fill="none" stroke="url(#' + id + ')" stroke-width="8" stroke-linecap="round"/>' +
        '<path d="M152 80 C168 98 168 120 152 138" fill="none" stroke="url(#' + id + ')" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M152 82 L152 136" fill="none" stroke="url(#' + id + ')" stroke-width="2"/>' +
        '<circle class="cut" cx="118" cy="58" r="2.8"/>';
    },

    cyclops: function (id) {
      return '<path d="M50 182 C52 142 72 128 100 128 C128 128 148 142 150 182 Z"/>' +
        '<ellipse cx="100" cy="92" rx="34" ry="36"/>' +
        '<ellipse class="cut" cx="100" cy="92" rx="14" ry="10"/>' +
        '<circle cx="100" cy="92" r="5" fill="url(#' + id + ')"/>' +
        '<path class="cut" d="M84 116 Q100 124 116 116" fill="none" stroke="#0b100e" stroke-width="4" stroke-linecap="round"/>';
    },

    pegasus: function () {
      return '<path d="M88 110 C68 84 40 74 16 82 C38 90 54 104 68 122 Z"/>' +
        '<ellipse cx="96" cy="140" rx="44" ry="22" transform="rotate(-8 96 140)"/>' +
        '<path d="M126 130 C134 112 144 100 158 94 L170 106 C158 112 148 124 140 140 Z"/>' +
        '<path d="M154 92 C158 80 170 76 178 82 C172 88 170 96 170 104 L158 108 Z"/>' +
        '<path d="M54 148 L34 166 L44 172 L64 156 Z"/>' +
        '<path d="M128 146 L146 164 L136 170 L118 154 Z"/>' +
        '<path d="M74 156 L66 176 L78 178 L84 158 Z"/>' +
        '<path d="M52 134 C34 128 22 136 18 150 C30 142 42 140 54 144 Z"/>' +
        '<circle class="cut" cx="166" cy="86" r="2.6"/>';
    },

    tarasque: function () {
      return '<path d="M74 80 L62 60 L84 72 Z"/><path d="M92 72 L92 50 L104 70 Z"/><path d="M114 72 L128 54 L132 76 Z"/>' +
        '<path d="M52 134 C50 98 74 72 104 72 C134 72 156 98 154 134 Z"/>' +
        '<ellipse cx="154" cy="122" rx="22" ry="17"/>' +
        '<path d="M170 126 L184 130 L170 136 Z"/>' +
        '<rect x="60" y="134" width="12" height="32" rx="5"/>' +
        '<rect x="84" y="136" width="12" height="32" rx="5"/>' +
        '<rect x="108" y="136" width="12" height="32" rx="5"/>' +
        '<rect x="130" y="134" width="12" height="32" rx="5"/>' +
        '<path d="M52 132 C34 128 24 114 26 98 C36 112 46 120 58 122 Z"/>' +
        '<circle class="cut" cx="158" cy="118" r="3.4"/>' +
        '<path class="cut" d="M146 134 L149 143 L153 134 Z"/>';
    },

    gargoyle: function () {
      var wing = '<path d="M86 114 C64 86 36 78 14 88 C36 96 52 110 64 126 Z"/>';
      return wing + '<g transform="translate(200 0) scale(-1 1)">' + wing + '</g>' +
        '<ellipse cx="106" cy="108" rx="34" ry="28"/>' +
        '<path d="M132 102 C150 104 162 112 166 122 C152 128 134 124 120 120 Z"/>' +
        '<path d="M84 86 C80 70 86 58 98 50 C96 64 96 76 100 86 Z"/>' +
        '<circle class="cut" cx="118" cy="102" r="4"/>' +
        '<path d="M136 124 L138 138 L146 124 Z"/>' +
        '<path d="M92 122 L96 132 L102 124 Z"/>';
    },

    mermaid: function () {
      return '<path d="M72 68 C54 78 46 100 52 126 C64 108 78 98 94 94 Z"/>' +
        '<circle cx="98" cy="78" r="16"/>' +
        '<path d="M88 92 C84 108 88 120 96 128 L112 128 C118 116 118 104 112 92 Z"/>' +
        '<path d="M96 126 C78 146 82 168 108 172 C128 174 140 164 148 150 C136 162 118 162 108 152 C102 144 104 136 110 128 Z"/>' +
        '<path d="M140 158 L162 150 L154 170 Z"/>' +
        '<circle class="cut" cx="104" cy="76" r="2.6"/>';
    },

    wolf: function () {
      return '<path d="M72 74 L62 32 L88 54 Z"/><path d="M100 66 L110 28 L122 60 Z"/>' +
        '<path d="M68 82 C66 60 84 50 102 50 C122 50 136 64 136 86 L134 104 L112 106 L104 128 L84 128 L80 106 L68 100 Z"/>' +
        '<path d="M120 84 C140 86 154 94 160 108 C146 112 130 110 118 106 Z"/>' +
        '<circle class="cut" cx="106" cy="80" r="4"/>' +
        '<path class="cut" d="M136 105 L139 117 L145 105 Z"/>';
    },

    spirit: function () {
      return '<path d="M80 66 C88 40 112 34 124 46 C112 50 104 60 100 72 Z"/>' +
        '<circle cx="98" cy="82" r="20"/>' +
        '<path d="M78 82 C62 76 52 66 52 54 C64 60 74 66 82 72 Z"/>' +
        '<path d="M118 82 C134 76 144 66 144 54 C132 60 122 66 114 72 Z"/>' +
        '<path d="M80 100 C74 122 76 142 84 158 L114 158 C122 142 124 122 116 100 Z"/>' +
        '<ellipse cx="76" cy="170" rx="19" ry="8"/><ellipse cx="124" cy="170" rx="19" ry="8"/>' +
        '<path d="M82 108 C66 116 58 128 56 140 C64 132 74 126 84 122 Z"/>' +
        '<circle class="cut" cx="90" cy="82" r="3.4"/><circle class="cut" cx="106" cy="82" r="3.4"/>';
    },

    imp: function (id) {
      return '<path d="M38 164 C68 154 100 174 132 162 C152 154 162 142 158 128" fill="none" stroke="url(#' + id + ')" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M84 76 C92 52 116 46 130 58 C118 62 110 72 106 82 Z"/>' +
        '<circle cx="102" cy="86" r="18"/>' +
        '<path d="M92 102 C88 122 92 138 100 148 L116 148 C122 134 122 118 116 102 Z"/>' +
        '<path d="M100 148 L94 174 L112 174 L110 148 Z"/>' +
        '<path d="M92 110 C74 116 62 128 60 142 C70 132 80 126 92 122 Z"/>' +
        '<path d="M116 110 C130 112 140 122 142 134 C134 126 126 122 118 120 Z"/>' +
        '<circle class="cut" cx="96" cy="84" r="3"/><circle class="cut" cx="108" cy="84" r="3"/>';
    },

    giant: function (id) {
      return '<g fill="none" stroke="url(#' + id + ')" stroke-linecap="round">' +
        '<path d="M78 86 L50 128 L56 158" stroke-width="15"/>' +
        '<path d="M122 86 L150 128 L144 158" stroke-width="15"/>' +
        '<path d="M88 134 L82 174" stroke-width="20"/>' +
        '<path d="M112 134 L118 174" stroke-width="20"/>' +
        '</g>' +
        '<path d="M72 70 C62 96 68 124 84 136 L116 136 C132 124 138 96 128 70 C118 58 82 58 72 70 Z"/>' +
        '<circle cx="100" cy="46" r="15"/>';
    },

    dolphin: function (id) {
      return '<path d="M40 150 C56 112 88 86 128 80 C142 78 154 82 162 92 C146 94 134 100 126 110 C138 110 150 114 158 122 C138 126 120 126 104 122" fill="none" stroke="url(#' + id + ')" stroke-width="22" stroke-linecap="round"/>' +
        '<path d="M96 82 C98 62 112 48 128 44 C120 58 116 72 118 84 Z"/>' +
        '<path d="M44 152 C32 158 22 156 14 148 C26 146 34 140 40 132 Z"/>' +
        '<circle class="cut" cx="144" cy="86" r="3"/>';
    },

    frog: function () {
      return '<ellipse cx="100" cy="120" rx="52" ry="44"/>' +
        '<circle cx="72" cy="78" r="18"/><circle cx="128" cy="78" r="18"/>' +
        '<circle class="cut" cx="72" cy="78" r="6"/><circle class="cut" cx="128" cy="78" r="6"/>' +
        '<path class="cut" d="M62 122 Q100 144 138 122 Q100 132 62 122 Z"/>' +
        '<ellipse cx="56" cy="162" rx="22" ry="11"/><ellipse cx="144" cy="162" rx="22" ry="11"/>';
    },

    bunyip: function (id) {
      return '<circle cx="60" cy="78" r="16"/><circle cx="132" cy="78" r="16"/>' +
        '<ellipse cx="96" cy="112" rx="46" ry="40"/>' +
        '<path d="M70 140 C64 156 66 168 74 178 C76 164 82 152 90 144 Z"/>' +
        '<path d="M122 140 C128 156 126 168 118 178 C116 164 110 152 102 144 Z"/>' +
        '<circle class="cut" cx="80" cy="104" r="5"/><circle class="cut" cx="112" cy="104" r="5"/>' +
        '<ellipse class="cut" cx="90" cy="126" rx="4" ry="3"/><ellipse class="cut" cx="102" cy="126" rx="4" ry="3"/>' +
        '<path d="M28 152 C36 146 44 146 50 152 M150 152 C156 146 164 146 172 152" fill="none" stroke="url(#' + id + ')" stroke-width="4" stroke-linecap="round"/>';
    },

    yowie: function () {
      return '<circle cx="100" cy="54" r="22"/>' +
        '<path d="M76 70 C62 94 60 124 68 148 L64 180 L84 180 L88 158 L112 158 L116 180 L136 180 L132 148 C140 124 138 94 124 70 C116 56 84 56 76 70 Z"/>' +
        '<path d="M78 84 C58 102 50 132 54 156 C62 142 70 126 82 112 Z"/>' +
        '<path d="M122 84 C142 102 150 132 146 156 C138 142 130 126 118 112 Z"/>' +
        '<path class="cut" d="M86 52 Q92 48 98 52 M102 52 Q108 48 114 52" fill="none" stroke="#0b100e" stroke-width="3" stroke-linecap="round"/>';
    },

    tiger: function () {
      return '<path d="M64 72 L58 40 L84 58 Z"/><path d="M136 72 L142 40 L116 58 Z"/>' +
        '<circle cx="100" cy="100" r="42"/>' +
        '<path d="M62 104 L42 112 L60 122 L44 134 L66 136 Z"/><path d="M138 104 L158 112 L140 122 L156 134 L134 136 Z"/>' +
        '<path class="cut" d="M100 60 V80 M86 64 L91 78 M114 64 L109 78" fill="none" stroke="#0b100e" stroke-width="5" stroke-linecap="round"/>' +
        '<path class="cut" d="M72 92 L94 100 L88 106 Z"/><path class="cut" d="M128 92 L106 100 L112 106 Z"/>' +
        '<path class="cut" d="M100 108 V116 M100 116 C92 124 84 122 82 117 M100 116 C108 124 116 122 118 117" fill="none" stroke="#0b100e" stroke-width="4" stroke-linecap="round"/>';
    },

    ironbeast: function () {
      return '<circle cx="62" cy="62" r="14"/><circle cx="138" cy="62" r="14"/>' +
        '<circle cx="100" cy="104" r="52"/>' +
        '<circle class="cut" cx="82" cy="92" r="5"/><circle class="cut" cx="118" cy="92" r="5"/>' +
        '<path class="cut" d="M72 110 L86 118 L100 111 L114 118 L128 110 L121 132 Q100 141 79 132 Z"/>' +
        '<path d="M80 118 L84 130 L91 121 Z"/><path d="M109 121 L116 130 L120 118 Z"/>' +
        '<rect x="148" y="98" width="11" height="46" rx="5" transform="rotate(20 153 121)"/>';
    }
  };

  /* 몬스터 1마리의 일러스트 SVG 문자열.
     opts.silhouette = true → 미발견 실루엣 */
  GEO.artSvg = function (monster, opts) {
    opts = opts || {};
    var country = GEO.COUNTRY_BY_ID[monster.c] || { accent: '#e8c17c', accentDark: '#7d5f31' };
    var id = 'ag' + (++uid);
    var sil = !!opts.silhouette;
    var fn = SHAPES[monster.art] || SHAPES.horned;
    var grad = sil
      ? '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a443e"/><stop offset="1" stop-color="#1a211e"/></linearGradient>'
      : '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4d8"/><stop offset=".3" stop-color="' + country.accent + '"/><stop offset="1" stop-color="' + country.accentDark + '"/></linearGradient>';
    var disc = sil
      ? '<radialGradient id="' + id + 'p" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#19211e"/><stop offset="1" stop-color="#090d0b"/></radialGradient>'
      : '<radialGradient id="' + id + 'p" cx="50%" cy="40%" r="62%"><stop offset="0" stop-color="#2b332c"/><stop offset="1" stop-color="#0a0e0c"/></radialGradient>';
    return '<svg class="art-svg' + (sil ? ' sil' : '') + '" viewBox="0 0 200 200" aria-hidden="true">' +
      '<defs>' + grad + disc + '</defs>' +
      '<circle cx="100" cy="100" r="90" fill="url(#' + id + 'p)"/>' +
      '<circle cx="100" cy="100" r="90" fill="none" stroke="' + (sil ? 'rgba(255,255,255,.10)' : 'rgba(232,193,124,.32)') + '" stroke-width="1.2"' + (sil ? ' stroke-dasharray="3 6"' : '') + '/>' +
      '<circle cx="100" cy="100" r="76" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="1"/>' +
      '<g class="fig" fill="url(#' + id + ')">' + fn(id) + '</g>' +
      (sil ? '<text x="100" y="118" text-anchor="middle" class="qmark">?</text>' : '') +
      '</svg>';
  };
})();
