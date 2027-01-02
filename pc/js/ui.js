/* 《芽斗士：萤野狂潮》 — 界面、角色选择、商店、升级与结算 */
(function (B) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const fmtTime = (sec) => {
    sec = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(sec / 60), s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };
  const fmtNum = (n) => Math.round(n || 0).toLocaleString('zh-CN');
  const round1 = (n) => Math.round((n || 0) * 10) / 10;

  /* ---------------- 角色头像 SVG（原创矢量小插画） ---------------- */
  let avatarSeq = 0;
  function ayaRealAvatarSvg(ch) {
    return `<svg class="avatar-art aya-botanical" viewBox="0 0 200 200" role="img" aria-label="${ch.name}的写实芽灵肖像">
      <defs>
        <linearGradient id="aya5-body" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#c5c099"/><stop offset=".38" stop-color="#8e9f72"/><stop offset="1" stop-color="#3c4637"/></linearGradient>
        <linearGradient id="aya5-leaf" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#667b4e"/><stop offset=".55" stop-color="#889c60"/><stop offset="1" stop-color="#aab67a"/></linearGradient>
        <linearGradient id="aya5-leaf2" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6a804f"/><stop offset="1" stop-color="#b0b77d"/></linearGradient>
        <radialGradient id="aya5-bg" cx="48%" cy="38%" r="68%"><stop offset="0" stop-color="#23352e"/><stop offset="1" stop-color="#08110f"/></radialGradient>
        <filter id="aya5-grain"><feTurbulence type="fractalNoise" baseFrequency=".82" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .09  0 0 0 0 .11  0 0 0 0 .08  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/><feBlend in="SourceGraphic" mode="multiply"/></filter>
      </defs>
      <circle cx="100" cy="100" r="97" fill="url(#aya5-bg)"/>
      <circle cx="100" cy="100" r="92" fill="none" stroke="#aca889" stroke-opacity=".22" stroke-width="1.4"/>
      <path d="M22 160 C45 151 69 156 94 163 C122 171 151 150 181 156" fill="none" stroke="#737b5e" stroke-opacity=".25" stroke-width="3"/>
      <ellipse cx="100" cy="171" rx="49" ry="11" fill="#020807" opacity=".58"/>
      <g fill="none" stroke="#3c3e2f" stroke-width="9" stroke-linecap="round">
        <path d="M85 158 C73 171 77 182 62 184"/><path d="M113 157 C129 167 125 180 143 182"/><path d="M99 163 C100 176 113 183 112 192"/>
      </g>
      <g fill="none" stroke="#899572" stroke-width="2.2" stroke-linecap="round" opacity=".55">
        <path d="M84 160 C75 170 78 178 67 181"/><path d="M114 159 C124 167 124 177 136 180"/>
      </g>
      <path d="M96 70 C76 74 59 97 61 125 C63 150 82 171 104 171 C132 171 151 145 147 118 C144 91 125 72 108 69 C103 68 100 69 96 70Z" fill="url(#aya5-body)" stroke="#283024" stroke-width="3.2"/>
      <g filter="url(#aya5-grain)" opacity=".45"><path d="M96 70 C76 74 59 97 61 125 C63 150 82 171 104 171 C132 171 151 145 147 118 C144 91 125 72 108 69Z" fill="#7e8668"/></g>
      <g fill="none" stroke="#d8d2ac" stroke-opacity=".22" stroke-width="1.5" stroke-linecap="round">
        <path d="M77 90 C72 111 73 133 83 150"/><path d="M91 81 C88 106 91 128 99 150"/><path d="M108 84 C117 98 120 119 116 143"/><path d="M130 99 C137 115 136 133 128 148"/>
        <path d="M77 133 C82 136 87 136 92 132"/><path d="M115 139 C120 141 124 140 128 137"/>
      </g>
      <g fill="#2e3e30" opacity=".45">
        <ellipse cx="73" cy="121" rx="8" ry="13" transform="rotate(-24 73 121)"/><ellipse cx="135" cy="142" rx="6" ry="4" transform="rotate(36 135 142)"/>
      </g>
      <g fill="none" stroke="#5d674d" stroke-width="5.5" stroke-linecap="round">
        <path d="M99 72 C98 59 96 49 94 38"/><path d="M100 66 C104 55 109 47 116 38"/>
      </g>
      <path d="M95 51 C76 51 57 37 40 14 C66 14 87 25 96 44 C98 47 97 50 95 51Z" fill="url(#aya5-leaf)" stroke="#34412f" stroke-width="2.6"/>
      <path d="M96 48 C100 29 119 14 151 9 C143 31 122 47 100 51 C98 52 96 50 96 48Z" fill="url(#aya5-leaf2)" stroke="#34412f" stroke-width="2.6"/>
      <g fill="none" stroke="#485b3b" stroke-opacity=".68" stroke-width="1.5" stroke-linecap="round">
        <path d="M94 47 C80 39 64 28 51 20"/><path d="M82 40 L79 29 M72 34 L67 23 M114 36 C127 27 136 21 145 16"/><path d="M121 30 L126 21 M131 25 L137 18"/>
      </g>
      <g fill="#e4c37c" opacity=".86"><circle cx="48" cy="19" r="1.2"/><circle cx="74" cy="29" r=".9"/><circle cx="141" cy="17" r="1.15"/></g>
      <g><ellipse cx="130" cy="33" rx="4.4" ry="5.6" fill="#d7e1bc" opacity=".72" transform="rotate(28 130 33)"/><ellipse cx="128.8" cy="31.8" rx="1.4" ry="2" fill="#f5f1dc" opacity=".8"/></g>
      <g>
        <ellipse cx="80" cy="112" rx="8" ry="5.2" transform="rotate(11 80 112)" fill="#1b2118"/>
        <ellipse cx="119" cy="110" rx="8" ry="5.2" transform="rotate(-12 119 110)" fill="#1b2118"/>
        <ellipse cx="80.8" cy="113.5" rx="3.8" ry="2.5" transform="rotate(11 80.8 113.5)" fill="#927845" opacity=".65"/>
        <ellipse cx="118.2" cy="111.5" rx="3.8" ry="2.5" transform="rotate(-12 118.2 111.5)" fill="#927845" opacity=".65"/>
        <circle cx="78.8" cy="110.4" r="1.5" fill="#f4edd2"/><circle cx="117.3" cy="108.6" r="1.5" fill="#f4edd2"/>
      </g>
      <path d="M82 104 C87 101 92 103 96 106 M116 104 C112 101 107 101 102 104" fill="none" stroke="#4e5d42" stroke-width="2.7" stroke-linecap="round"/>
      <path d="M95 128 C99 131 104 131 108 127" fill="none" stroke="#2c3427" stroke-width="2" stroke-linecap="round"/>
      <g fill="#e2c68c" opacity=".8"><circle cx="96" cy="146" r="1.2"/><circle cx="101" cy="152" r=".8"/></g>
      <g fill="#a7bb85" opacity=".26"><path d="M65 144 C65 154 70 161 80 166 L78 168 C67 162 62 154 62 144Z"/></g>
    </svg>`;
  }
  function avatarSvg(ch) {
    /* Brotato 式全员重绘：圆豆身体、粗描边、大亮眼、分色高光与专属配饰。
     * 8 位角色共用一套轮廓语言，但剪影、头饰、眼镜/单片镜、表情与道具各不相同。 */
    const p = ch.palette, key = ch.id, id = ch.id + '_' + (++avatarSeq);
    const bodyPath = {
      aya: 'M100 50 C132 48 157 74 156 112 C155 148 131 171 100 171 C69 171 45 148 44 112 C43 74 68 48 100 50Z',
      lili: 'M100 48 C137 46 162 74 158 113 C155 151 130 175 100 175 C70 175 45 151 42 113 C38 74 63 46 100 48Z',
      ying: 'M100 48 C128 46 148 72 148 110 C148 148 126 172 100 172 C74 172 52 148 52 110 C52 72 72 46 100 48Z',
      bao: 'M100 50 C137 50 160 76 158 112 C157 150 131 173 100 173 C69 173 43 150 42 112 C40 76 63 50 100 50Z',
      jue: 'M100 48 C128 48 148 67 150 90 L150 134 C150 153 128 172 100 172 C72 172 50 153 50 134 L50 90 C52 67 72 48 100 48Z',
      ouou: 'M100 48 C134 46 158 72 158 110 C158 148 134 172 100 172 C66 172 42 148 42 110 C42 72 66 46 100 48Z',
      zhusun: 'M100 44 C126 42 144 66 142 104 C140 146 131 173 100 174 C69 173 60 146 58 104 C56 66 74 42 100 44Z',
      songzhen: 'M100 42 C125 44 146 66 151 97 C157 132 134 172 100 174 C66 172 43 132 49 97 C54 66 75 44 100 42Z'
    }[key] || 'M100 50 C134 48 158 74 157 112 C156 148 132 171 100 171 C68 171 44 148 43 112 C42 74 66 48 100 50Z';
    const irisColor = { aya: '#40a565', lili: '#7a4429', ying: '#d39a2c', bao: '#bd6d2e', jue: '#198d84', ouou: '#3d8b8c', zhusun: '#6b9b44', songzhen: '#b77b24' }[key] || '#2d4a3d';
    let back = '', head = '', extra = '', front = '', brows = '', mouth = '';
    if (key === 'aya') {
      back = `<g opacity=".9">
        <path d="M34 54 C41 40 56 34 70 36 C62 49 49 57 34 54Z" fill="${p.leaf}" stroke="#061713" stroke-width="4"/>
        <path d="M166 140 C155 138 146 128 145 114 C160 117 169 126 166 140Z" fill="${p.leaf}" stroke="#061713" stroke-width="4"/>
      </g>`;
      head = `
        <path d="M101 61 C99 47 100 35 103 22" fill="none" stroke="#2e9566" stroke-width="9" stroke-linecap="round"/>
        <path d="M101 44 C80 42 61 29 53 8 C80 10 98 22 101 44Z" fill="${p.leaf}" stroke="#061713" stroke-width="7" stroke-linejoin="round"/>
        <path d="M103 40 C123 38 145 23 155 3 C126 6 109 18 103 40Z" fill="#c4f578" stroke="#061713" stroke-width="7" stroke-linejoin="round"/>
        <path d="M94 38 C83 30 72 20 62 13 M108 34 C121 27 134 19 145 11" fill="none" stroke="rgba(7,30,22,.35)" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="118" cy="24" r="6.5" fill="${p.accent}" stroke="#061713" stroke-width="3.2"/>
      `;
      brows = `<path d="M62 94 Q73 88 89 94 M138 94 Q127 88 111 94" fill="none" stroke="#246e4d" stroke-width="5" stroke-linecap="round"/>`;
      mouth = `<path d="M89 142 Q100 157 111 142" fill="none" stroke="#061713" stroke-width="5.2" stroke-linecap="round"/><path d="M95 149 Q100 153 105 149" fill="none" stroke="#d46277" stroke-width="2.6" stroke-linecap="round"/>`;
      extra = `<g fill="#c78c3e" opacity=".8"><circle cx="62" cy="132" r="1.8"/><circle cx="58" cy="137" r="1.3"/><circle cx="139" cy="132" r="1.8"/><circle cx="143" cy="137" r="1.3"/></g>`;
      front = `<path d="M52 152 C45 146 38 140 30 137 C36 147 43 153 52 152Z" fill="${p.leaf}" stroke="#061713" stroke-width="4" stroke-linejoin="round"/>`;
    } else if (key === 'lili') {
      back = `<path d="M52 64 C56 44 74 30 100 26 C126 30 144 44 148 64 C130 58 114 60 100 56 C86 60 70 58 52 64Z" fill="#6e3e2a" stroke="#061713" stroke-width="7" stroke-linejoin="round"/>`;
      head = `
        <path d="M100 42 C98 34 99 27 102 20" fill="none" stroke="#633b27" stroke-width="9" stroke-linecap="round"/>
        <path d="M46 94 C44 64 68 38 100 38 C132 38 156 64 154 94 C135 84 119 87 100 84 C81 87 65 84 46 94Z" fill="#8c5631" stroke="#061713" stroke-width="8" stroke-linejoin="round"/>
        <path d="M68 66 L57 34 L83 55 M100 48 L103 19 L117 48 M131 65 L148 36 L142 70" fill="#a56d45" stroke="#061713" stroke-width="6" stroke-linejoin="round"/>
        <path d="M75 62 C84 52 96 48 107 49" fill="none" stroke="rgba(255,225,176,.55)" stroke-width="5" stroke-linecap="round"/>
      `;
      brows = `<path d="M63 95 L88 103 M137 95 L112 103" fill="none" stroke="#4f2d20" stroke-width="6.2" stroke-linecap="round"/>`;
      mouth = `<path d="M89 143 Q100 153 111 143" fill="none" stroke="#061713" stroke-width="5" stroke-linecap="round"/><path d="M103 148 L106 157 L109 148" fill="#fff4d8" stroke="#061713" stroke-width="2.6" stroke-linejoin="round"/>`;
      extra = `<path d="M76 158 C84 166 94 168 100 168 C108 168 117 166 124 158" fill="none" stroke="rgba(255,215,160,.28)" stroke-width="3" stroke-linecap="round"/>`;
      front = `<g transform="translate(150 136)"><path d="M-3 20 L-11 30 M3 20 L11 30" stroke="#061713" stroke-width="5" stroke-linecap="round"/><path d="M-11 -12 C-11 -22 -5 -28 0 -29 C5 -28 11 -22 11 -12 C5 -15 -5 -15 -11 -12Z" fill="#d9a05f" stroke="#061713" stroke-width="4" stroke-linejoin="round"/><path d="M0 -1 C-9 -1 -12 8 -9 15 C-5 22 5 22 9 15 C12 8 9 -1 0 -1Z" fill="#f0c98b" stroke="#061713" stroke-width="4"/><path d="M-4 7 Q0 3 4 7" fill="none" stroke="#061713" stroke-width="2.4" stroke-linecap="round"/></g>`;
    } else if (key === 'ying') {
      back = `<g>
        <ellipse cx="43" cy="104" rx="24" ry="50" transform="rotate(-28 43 104)" fill="rgba(198,240,255,.34)" stroke="#a9e6ff" stroke-width="5"/>
        <ellipse cx="157" cy="104" rx="24" ry="50" transform="rotate(28 157 104)" fill="rgba(198,240,255,.34)" stroke="#a9e6ff" stroke-width="5"/>
        <ellipse cx="53" cy="141" rx="16" ry="31" transform="rotate(-44 53 141)" fill="rgba(255,228,128,.22)" stroke="#ffe9a8" stroke-width="4"/>
        <ellipse cx="147" cy="141" rx="16" ry="31" transform="rotate(44 147 141)" fill="rgba(255,228,128,.22)" stroke="#ffe9a8" stroke-width="4"/>
        <path d="M31 92 C41 108 50 126 56 148 M169 92 C159 108 150 126 144 148" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <circle cx="46" cy="40" r="6" fill="none" stroke="#ffe480" stroke-width="2" opacity=".6"/>
      <path d="M164 44 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" fill="#ffe480" opacity=".9"/>`;
      head = `
        <path d="M92 62 Q80 41 73 27" fill="none" stroke="#5148c9" stroke-width="6" stroke-linecap="round"/>
        <path d="M108 62 Q120 41 128 26" fill="none" stroke="#5148c9" stroke-width="6" stroke-linecap="round"/>
        <circle cx="72" cy="25" r="13" fill="rgba(255,227,128,.28)"/>
        <circle cx="129" cy="24" r="13" fill="rgba(255,227,128,.28)"/>
        <circle cx="72" cy="25" r="7" fill="${p.accent}" stroke="#061713" stroke-width="3"/>
        <circle cx="129" cy="24" r="7" fill="${p.accent}" stroke="#061713" stroke-width="3"/>
      `;
      brows = `<path d="M62 94 Q73 87 89 92 M138 94 Q127 87 111 92" fill="none" stroke="#3c33a4" stroke-width="5" stroke-linecap="round"/>`;
      mouth = `<ellipse cx="100" cy="149" rx="6.5" ry="7.5" fill="#3a1c26" stroke="#061713" stroke-width="4.2"/><circle cx="100" cy="153" r="3" fill="#ff8bae"/>`;
      extra = `<g fill="#ffe480"><circle cx="86" cy="120" r="1.6"/><circle cx="130" cy="120" r="1.6"/></g><path d="M62 150 l3 6.5 6.5 3 -6.5 3 -3 6.5 -3 -6.5 -6.5 -3 6.5 -3z" fill="#ffe589" opacity=".92"/>`;
      front = `<g transform="translate(161 96)"><circle r="13" fill="rgba(255,227,128,.2)"/><circle r="9" fill="#ffe480" stroke="#061713" stroke-width="4"/><path d="M-9 -1 Q0 -7 9 -1 M-9 4 Q0 -2 9 4" fill="none" stroke="#b98b2a" stroke-width="2" opacity=".8"/><path d="M-13 -8 Q-18 -16 -12 -20 M-3 -15 Q-3 -23 3 -25" fill="none" stroke="#fff5c2" stroke-width="2.2" stroke-linecap="round"/></g>`;
    } else if (key === 'bao') {
      back = `<g stroke="#061713" stroke-width="6" stroke-linejoin="round">
        <ellipse cx="100" cy="58" rx="23" ry="38" transform="rotate(-48 100 112)" fill="${p.leaf}"/>
        <ellipse cx="100" cy="58" rx="23" ry="38" transform="rotate(-24 100 112)" fill="#ffd076"/>
        <ellipse cx="100" cy="58" rx="23" ry="38" fill="#ffad68"/>
        <ellipse cx="100" cy="58" rx="23" ry="38" transform="rotate(24 100 112)" fill="#ffd076"/>
        <ellipse cx="100" cy="58" rx="23" ry="38" transform="rotate(48 100 112)" fill="${p.leaf}"/>
      </g>`;
      head = `
        <path d="M100 62 C102 50 105 42 110 35" fill="none" stroke="#3d8a58" stroke-width="7" stroke-linecap="round"/>
        <path d="M108 43 C124 43 138 34 145 21 C125 21 112 28 108 43Z" fill="#90dd9d" stroke="#061713" stroke-width="5" stroke-linejoin="round"/>
        <path d="M107 43 C91 42 78 34 71 22 C91 21 102 29 107 43Z" fill="#b2efaa" stroke="#061713" stroke-width="5" stroke-linejoin="round"/>
      `;
      brows = `<path d="M63 92 Q72 86 88 92 M137 92 Q128 86 112 92" fill="none" stroke="#8e4c22" stroke-width="5" stroke-linecap="round"/>`;
      mouth = `<path d="M90 143 Q100 153 110 143" fill="none" stroke="#061713" stroke-width="5" stroke-linecap="round"/><path d="M96 148 Q100 151 104 148" fill="none" stroke="#d45c63" stroke-width="2.4" stroke-linecap="round"/>`;
      extra = `<g fill="#ff8f78" opacity=".7"><circle cx="64" cy="135" r="4"/><circle cx="136" cy="135" r="4"/></g>`;
      front = `<g fill="none" stroke="#ffd166" stroke-width="4.5">
        <circle cx="78" cy="112" r="21" fill="rgba(255,255,255,.10)"/><circle cx="122" cy="112" r="21" fill="rgba(255,255,255,.10)"/>
        <path d="M99 111 Q100 106 101 111 M57 108 L49 104 M143 108 L151 104"/>
      </g><path d="M70 103 Q78 98 86 103 M114 103 Q122 98 130 103" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2" stroke-linecap="round"/>`;
    } else if (key === 'jue') {
      back = `<path d="M52 116 C34 140 40 171 60 186 L140 186 C160 171 166 140 148 116Z" fill="#0c4141" stroke="#061713" stroke-width="6" stroke-linejoin="round"/>
      <g fill="none" stroke="#0c4141" stroke-width="5" stroke-linecap="round"><path d="M56 128 C45 108 38 86 36 64"/><path d="M146 128 C155 108 162 86 164 64"/></g>
      <path d="M42 110 C34 118 30 130 30 142" fill="none" stroke="#f4d16e" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
      head = `<g stroke="#061713" stroke-width="6" stroke-linejoin="round">
        <path d="M98 70 C75 72 52 54 40 28 C69 35 90 48 98 70Z" fill="#e8c263"/>
        <path d="M100 66 C93 44 99 24 108 6 C120 28 117 50 100 66Z" fill="${p.leaf}"/>
        <path d="M103 70 C125 68 148 50 161 25 C132 32 112 46 103 70Z" fill="${p.leaf}"/>
      </g>`;
      brows = `<path d="M62 93 L88 101 M138 93 L112 101" fill="none" stroke="#fff0bd" stroke-width="6.2" stroke-linecap="round"/>`;
      mouth = `<path d="M88 147 Q100 142 112 147" fill="none" stroke="#061713" stroke-width="5.2" stroke-linecap="round"/>`;
      extra = `<path d="M102 154 L94 164 L100 164 L96 174 L109 160 L103 160 L108 152Z" fill="#f4d16e" stroke="#061713" stroke-width="2.6" stroke-linejoin="round"/><path d="M66 128 L72 138 M68 130 L75 127" stroke="#d7b46a" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>`;
      front = `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M147 121 L159 118 L152 129 L163 127 L150 144" stroke="#061713" stroke-width="10"/><path d="M147 121 L159 118 L152 129 L163 127 L150 144" stroke="#f4d16e" stroke-width="5"/></g><path d="M128 77 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#ffe58a" opacity=".9"/>`;
    } else if (key === 'ouou') {
      back = `<g>
        <ellipse cx="100" cy="152" rx="64" ry="30" fill="${p.leaf}" stroke="#061713" stroke-width="6"/>
        <path d="M42 151 C66 151 84 146 100 146 C116 146 134 151 158 151" fill="none" stroke="rgba(45,96,58,.45)" stroke-width="2.5"/>
        <path d="M100 146 L119 120 M100 146 L81 120 M100 146 L138 132 M100 146 L62 132" fill="none" stroke="rgba(45,96,58,.4)" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M27 174 Q48 169 68 174 M132 174 Q152 169 173 174" fill="none" stroke="#a9e7ff" stroke-width="3" stroke-linecap="round" opacity=".6"/>
      </g>
      <g transform="translate(100 46)">
        <ellipse cx="0" cy="-22" rx="12" ry="24" fill="#ffd0e1" stroke="#061713" stroke-width="5"/>
        <ellipse cx="-25" cy="-12" rx="12" ry="23" transform="rotate(-38 -25 -12)" fill="#ffb7d2" stroke="#061713" stroke-width="5"/>
        <ellipse cx="25" cy="-12" rx="12" ry="23" transform="rotate(38 25 -12)" fill="#ffb7d2" stroke="#061713" stroke-width="5"/>
        <ellipse cx="-35" cy="10" rx="10" ry="19" transform="rotate(-72 -35 10)" fill="#ffd0e1" stroke="#061713" stroke-width="5"/>
        <ellipse cx="35" cy="10" rx="10" ry="19" transform="rotate(72 35 10)" fill="#ffd0e1" stroke="#061713" stroke-width="5"/>
        <circle cx="0" cy="0" r="11" fill="#ffe08a" stroke="#061713" stroke-width="4.5"/>
        <circle cx="-3" cy="-3" r="3" fill="#fff4c8"/>
      </g>`;
      brows = `<path d="M63 94 Q73 88 89 93 M137 94 Q127 88 111 93" fill="none" stroke="#2f766e" stroke-width="4.8" stroke-linecap="round"/>`;
      mouth = `<path d="M90 146 Q100 153 110 146" fill="none" stroke="#061713" stroke-width="5" stroke-linecap="round"/>`;
      extra = `<g fill="none" stroke="#2f766e" stroke-width="3.5" stroke-linecap="round"><path d="M45 104 C54 98 66 98 77 103 M155 104 C146 98 134 98 123 103"/></g>
      <g fill="#bfefff" stroke="#061713" stroke-width="2.2"><path d="M39 76 C34 86 35 92 41 94 C47 92 47 86 39 76Z"/><path d="M162 114 C158 122 159 127 164 128 C169 127 169 122 162 114Z"/></g>`;
      front = `<path d="M62 152 C72 158 86 160 100 160" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-linecap="round"/><path d="M138 152 C128 158 114 160 100 160" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="3" stroke-linecap="round"/>`;
    } else if (key === 'zhusun') {
      back = `<path d="M58 146 C48 158 50 173 63 180 C70 173 78 175 86 183 C92 174 100 178 100 183 C100 178 108 174 114 183 C122 175 130 173 137 180 C150 173 152 158 142 146Z" fill="#fff7de" stroke="#061713" stroke-width="6" stroke-linejoin="round"/>
      <g fill="none" stroke="rgba(154,175,125,.7)" stroke-width="2.2" stroke-linecap="round"><path d="M62 168 Q55 172 56 178 M74 170 Q68 174 69 180 M130 170 Q136 174 135 180 M142 168 Q149 172 148 178"/></g>`;
      head = `<g stroke="#061713" stroke-width="6.5" stroke-linejoin="round">
        <path d="M78 62 C82 40 90 22 100 8 C110 22 118 40 122 62Z" fill="#a8dd84"/>
        <path d="M82 52 Q100 43 118 52 M87 34 Q100 27 113 34" fill="none" stroke="#6c9d5b" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M83 50 C72 47 64 40 59 30 C72 32 81 39 83 50Z" fill="#c9f198"/>
        <path d="M117 52 C128 49 137 42 142 32 C129 34 119 41 117 52Z" fill="#c9f198"/>
      </g><path d="M97 28 L94 52" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-linecap="round"/>`;
      brows = `<path d="M65 95 Q74 89 89 94 M135 95 Q126 89 111 94" fill="none" stroke="#7a815c" stroke-width="4.6" stroke-linecap="round"/>`;
      mouth = `<ellipse cx="100" cy="149" rx="5.2" ry="6.6" fill="#3a1c26" stroke="#061713" stroke-width="4"/>`;
      extra = `<path d="M75 158 Q100 165 125 158 M72 164 Q100 171 128 164" fill="none" stroke="#9fbf7d" stroke-width="2.8" stroke-linecap="round" opacity=".75"/>`;
      front = `<g transform="translate(151 139)">
        <path d="M0 -23 C-4 -31 -11 -33 -13 -37 C-4 -37 0 -31 0 -23Z" fill="#d9f9a5" stroke="#061713" stroke-width="4" stroke-linejoin="round"/>
        <rect x="-11" y="-22" width="22" height="39" rx="8" fill="#b9ed82" stroke="#061713" stroke-width="5"/>
        <path d="M-11 -4 L11 -4" stroke="#061713" stroke-width="3.4"/>
        <circle cx="-4.5" cy="-12" r="2.4" fill="#122017"/><circle cx="4.5" cy="-12" r="2.4" fill="#122017"/>
        <circle cx="-5.2" cy="-12.8" r=".8" fill="#fff"/><circle cx="3.8" cy="-12.8" r=".8" fill="#fff"/>
        <path d="M-3.5 -6 Q0 -2.5 3.5 -6" fill="none" stroke="#122017" stroke-width="2.2" stroke-linecap="round"/>
      </g>`;
    } else if (key === 'songzhen') {
      back = `<g fill="none" stroke-linecap="round">
        <path d="M60 64 C48 52 40 42 32 30 M152 64 C162 52 168 42 174 30" stroke="#2f6b4a" stroke-width="4.5"/>
        <path d="M48 50 L34 48 M44 44 L32 38 M52 56 L42 62 M152 50 L164 46 M156 44 L168 36 M148 56 L158 62" stroke="#7fc764" stroke-width="3.2"/>
      </g><g fill="#ffd76a" opacity=".75"><circle cx="38" cy="150" r="3"/><circle cx="166" cy="92" r="2.2"/><circle cx="150" cy="28" r="1.8"/></g>`;
      head = `<g stroke="#061713" stroke-width="6.5" stroke-linejoin="round">
        <path d="M68 82 C66 54 82 34 100 29 C118 34 134 54 132 82 C120 73 108 77 100 75 C92 77 80 73 68 82Z" fill="#8a5c3b"/>
        <path d="M78 60 C88 54 100 56 108 62 M86 46 C94 42 106 44 112 50 M77 74 C88 68 112 68 123 74" fill="none" stroke="#d0a269" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M74 56 C67 45 65 34 67 22 C76 28 82 42 77 55Z" fill="#9fdc7b"/>
        <path d="M126 56 C133 45 135 34 133 22 C124 28 118 42 123 55Z" fill="#9fdc7b"/>
      </g>`;
      brows = `<path d="M62 95 L88 101 M138 95 L112 101" fill="none" stroke="#6c4527" stroke-width="5.8" stroke-linecap="round"/>`;
      mouth = `<path d="M90 144 Q100 153 110 144" fill="none" stroke="#061713" stroke-width="5" stroke-linecap="round"/>`;
      extra = `<g transform="translate(100 160)">
        <path d="M-1 -10 C-9 -5 -9 6 0 11 C9 6 9 -5 1 -10Z" fill="#ffbe4f" stroke="#061713" stroke-width="3.8"/>
        <path d="M-3 -2 C-4 2 -4 5 -1 7" fill="none" stroke="#fff5c2" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="2" cy="4" r="1.6" fill="#7a4a1c"/><circle cx="2.4" cy="0" r=".8" fill="#fff5c2"/>
        <path d="M-8 -8 C-14 -6 -17 -2 -15 2 M8 -8 C14 -6 17 -2 15 2" fill="none" stroke="#c58d3a" stroke-width="2.2" stroke-linecap="round"/>
      </g>`;
      front = `<g fill="none" stroke-linecap="round"><path d="M101 112 Q112 90 126 98" stroke="#ffcf75" stroke-width="3.2" opacity=".7"/><path d="M144 130 L155 143" stroke="#061713" stroke-width="7"/><path d="M144 130 L155 143" stroke="#ffcf75" stroke-width="3.6"/></g>
      <circle cx="122" cy="112" r="21" fill="rgba(255,240,190,.12)" stroke="#ffcf75" stroke-width="4.2"/>
      <path d="M108 103 Q114 97 124 100" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.2" stroke-linecap="round"/>`;
    }
    if (key === 'ouou') {
      extra += `<g fill="none" stroke="#2f766e" stroke-width="3.2" stroke-linecap="round"><path d="M62 109 L55 105 M62 114 L54 114 M138 109 L145 105 M138 114 L146 114"/></g>`;
    }
    const arms = key === 'jue'
      ? `<ellipse cx="45" cy="136" rx="14" ry="21" transform="rotate(-20 45 136)" fill="${p.body}" stroke="#061713" stroke-width="7"/>`
      : `<ellipse cx="43" cy="134" rx="14" ry="21" transform="rotate(-20 43 134)" fill="${p.body}" stroke="#061713" stroke-width="7"/>
         <ellipse cx="157" cy="134" rx="14" ry="21" transform="rotate(20 157 134)" fill="${p.body}" stroke="#061713" stroke-width="7"/>`;
    const browsFinal = brows || `<path d="M63 94 Q73 88 89 94 M137 94 Q127 88 111 94" fill="none" stroke="#153a2d" stroke-width="5" stroke-linecap="round"/>`;
    const mouthFinal = mouth || `<path d="M90 144 Q100 153 110 144" fill="none" stroke="#061713" stroke-width="5" stroke-linecap="round"/>`;
    return `<svg class="avatar-art brotato-avatar brotato-${key}" viewBox="0 0 200 200" role="img" aria-label="${ch.name}的 Brotato 式肖像">
      <defs>
        <radialGradient id="ag-bg-${id}" cx="50%" cy="34%" r="66%">
          <stop offset="0" stop-color="${p.light}" stop-opacity=".58"/>
          <stop offset=".52" stop-color="${p.body}" stop-opacity=".2"/>
          <stop offset="1" stop-color="#051416" stop-opacity=".96"/>
        </radialGradient>
        <linearGradient id="ag-bd-${id}" x1=".2" y1="0" x2=".8" y2="1">
          <stop offset="0" stop-color="${p.light}"/>
          <stop offset=".34" stop-color="${p.body}"/>
          <stop offset="1" stop-color="${p.dark}"/>
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="96" fill="url(#ag-bg-${id})"/>
      <circle cx="100" cy="100" r="91" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="2.4"/>
      <circle cx="100" cy="100" r="82" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="1.6" stroke-dasharray="3 8"/>
      ${back}
      <ellipse cx="100" cy="177" rx="52" ry="11" fill="rgba(0,0,0,.28)"/>
      <ellipse cx="78" cy="169" rx="19" ry="11.5" transform="rotate(-8 78 169)" fill="${p.dark}" stroke="#061713" stroke-width="6.5"/>
      <ellipse cx="122" cy="169" rx="19" ry="11.5" transform="rotate(8 122 169)" fill="${p.dark}" stroke="#061713" stroke-width="6.5"/>
      ${arms}
      <path d="${bodyPath}" fill="url(#ag-bd-${id})" stroke="#061713" stroke-width="9" stroke-linejoin="round"/>
      <ellipse cx="100" cy="143" rx="32" ry="24" fill="rgba(255,255,255,.10)"/>
      <path d="M56 141 C62 159 80 168 100 168 C120 168 138 159 144 141" fill="none" stroke="rgba(0,0,0,.16)" stroke-width="8" stroke-linecap="round"/>
      <ellipse cx="77" cy="82" rx="23" ry="12" transform="rotate(-25 77 82)" fill="rgba(255,255,255,.30)"/>
      ${head}
      <ellipse cx="78" cy="112" rx="14.5" ry="17.5" fill="#fffdf4" stroke="#061713" stroke-width="5.2"/>
      <ellipse cx="122" cy="112" rx="14.5" ry="17.5" fill="#fffdf4" stroke="#061713" stroke-width="5.2"/>
      <ellipse cx="81" cy="116" rx="8.8" ry="10.5" fill="${irisColor}"/>
      <ellipse cx="125" cy="116" rx="8.8" ry="10.5" fill="${irisColor}"/>
      <circle cx="82" cy="116" r="4.4" fill="#101814"/><circle cx="126" cy="116" r="4.4" fill="#101814"/>
      <circle cx="78.5" cy="108.5" r="3" fill="#fff"/><circle cx="122.5" cy="108.5" r="3" fill="#fff"/>
      <circle cx="85.5" cy="121" r="1.3" fill="#fff" opacity=".8"/><circle cx="129.5" cy="121" r="1.3" fill="#fff" opacity=".8"/>
      ${browsFinal}
      <ellipse cx="61" cy="137" rx="9.5" ry="6" fill="${p.cheek}" opacity=".55"/>
      <ellipse cx="139" cy="137" rx="9.5" ry="6" fill="${p.cheek}" opacity=".55"/>
      ${mouthFinal}
      ${extra}
      ${front}
    </svg>`;
  }
  function iconOfWeapon(id) { return B.WEAPON_ICONS[id] || ''; }

  /* ---------------- 61 件奇物的独立矢量造型（2.4） ----------------
   * 每件奇物有专属 art 键；不再使用统一的圆形印章底板。
   * 所有图形均为内联 SVG，无外链素材；轮廓 + 高光 + 阴影用同一套描边语言。
   */
  function itemArtSvg(item, size) {
    const d = '#0b2325', h = '#fff2c7';
    const o = `fill="none" stroke="${d}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
    const S = {
      leafCharm: `<path d="M32 6 C29 14 28 20 31 27" ${o}/><path d="M32 17 C18 17 9 28 13 42 C17 53 34 58 47 47 C58 37 51 19 32 17Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M32 23 C27 31 29 40 34 49" ${o}/><path d="M30 35 C37 32 42 28 44 23 M29 41 C23 39 20 35 18 31" ${o}/><circle cx="23" cy="39" r="2.5" fill="${h}"/>`,
      pebble: `<path d="M8 39 C8 29 17 19 29 15 C39 11 52 15 57 27 C61 39 54 52 40 56 C25 60 11 52 8 39Z" fill="currentColor" stroke="${d}" stroke-width="2.7"/><path d="M19 28 C24 22 33 19 40 21" fill="none" stroke="${h}" stroke-width="3" opacity=".65"/><path d="M37 31 L44 38 L40 45 L47 51" ${o}/><path d="M17 44 C20 49 26 52 31 53" ${o} opacity=".6"/>`,
      feather: `<path d="M11 56 C21 42 33 24 55 7 C53 28 43 43 24 52 C19 55 15 57 11 56Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M9 58 C20 44 34 29 51 12" ${o}/><path d="M27 35 L20 33 M32 29 L25 25 M38 23 L33 18 M23 42 L30 45 M31 33 L39 39" ${o}/><path d="M44 17 C41 22 38 27 35 31" fill="none" stroke="${h}" stroke-width="2" opacity=".7"/>`,
      boot: `<path d="M22 8 L39 8 L38 30 C39 35 43 38 52 41 C59 43 59 53 52 56 L16 56 C10 56 8 51 9 44 L14 23 L22 22Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M14 48 C24 51 39 51 58 48" ${o}/><path d="M23 17 L38 17 M24 24 L35 30 M25 31 L33 36" ${o}/><path d="M13 7 C17 3 22 5 26 8 M38 8 C42 4 46 5 50 8" ${o}/>`,
      clover: `<path d="M32 32 C22 27 11 17 16 7 C22 1 30 9 32 22 C34 8 43 1 49 7 C55 15 45 26 32 32Z" fill="currentColor" stroke="${d}" stroke-width="2.4"/><path d="M32 32 C27 42 16 53 7 48 C1 42 9 34 22 32 C8 30 1 22 7 16 C15 10 26 20 32 32Z" fill="currentColor" stroke="${d}" stroke-width="2.4"/><path d="M32 32 C37 42 48 53 57 48 C63 42 55 34 42 32 C56 30 63 22 57 16 C49 10 38 20 32 32Z" fill="currentColor" stroke="${d}" stroke-width="2.4"/><path d="M32 32 C38 38 46 44 55 49" ${o}/><path d="M32 32 C40 41 46 50 55 53" ${o}/><path d="M32 32 C26 43 24 52 27 60" ${o}/>`,
      pouch: `<path d="M22 19 C20 14 23 9 32 8 C41 9 44 14 42 19 L48 27 C54 35 52 52 42 57 L22 57 C12 52 10 35 16 27Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M22 20 C26 23 38 23 42 20 M22 20 L15 13 M42 20 L49 13" ${o}/><path d="M24 16 L29 20 L24 22Z M40 16 L35 20 L40 22Z" fill="${h}"/><circle cx="32" cy="39" r="7" fill="none" stroke="${h}" stroke-width="2.3" opacity=".75"/><path d="M32 33 L34 39 L32 45 L30 39Z" fill="${h}" opacity=".8"/>`,
      acornShield: `<path d="M11 25 C13 10 27 4 34 4 C43 4 54 12 54 25 C54 31 49 32 44 30 L20 30 C15 32 10 31 11 25Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M20 30 L23 51 C24 58 31 61 33 61 C36 61 42 58 43 51 L46 30 C38 35 29 35 20 30Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M22 14 C28 9 42 9 48 15 M25 20 C31 16 42 16 48 21" ${o}/><path d="M34 6 L34 4 C34 1 39 2 40 5" ${o}/><path d="M29 40 C30 47 36 52 38 44" ${o} opacity=".6"/>`,
      fang: `<path d="M22 6 C31 11 42 10 49 5 C50 19 45 37 33 59 C30 53 30 46 30 39 C27 31 23 20 22 6Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M24 6 C23 15 27 25 32 33" ${o}/><path d="M26 17 C32 21 39 20 44 13" fill="none" stroke="${h}" opacity=".65" stroke-width="3"/><path d="M16 13 C20 20 25 25 31 29" ${o} opacity=".75"/>`,
      lantern: `<path d="M20 15 C10 7 18 2 32 4 C46 2 54 7 44 15" ${o}/><path d="M21 18 L43 18 L48 58 C43 62 21 62 16 58Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M18 25 L46 25 M17 51 L47 51 M24 18 L25 59 M40 18 L39 59" ${o}/><path d="M32 29 C24 37 27 48 32 50 C37 48 40 37 32 29Z" fill="${h}" opacity=".85"/><circle cx="32" cy="42" r="3" fill="${d}"/>`,
      berries: `<path d="M32 6 C31 15 32 23 35 31" ${o}/><path d="M32 14 C22 12 17 7 20 3 C28 4 33 8 32 14Z" fill="currentColor" stroke="${d}" stroke-width="2.1"/><circle cx="22" cy="39" r="12" fill="currentColor" stroke="${d}" stroke-width="2.5"/><circle cx="43" cy="34" r="11" fill="currentColor" stroke="${d}" stroke-width="2.5"/><circle cx="34" cy="49" r="12" fill="currentColor" stroke="${d}" stroke-width="2.5"/><circle cx="19" cy="34" r="3" fill="${h}" opacity=".7"/><circle cx="41" cy="29" r="2.7" fill="${h}" opacity=".7"/><circle cx="30" cy="45" r="3" fill="${h}" opacity=".6"/>`,
      glove: `<path d="M15 23 L11 35 C10 42 15 44 19 41 L25 31 L25 54 C18 56 14 60 19 63 L49 63 C55 60 51 55 46 53 L46 18 C46 9 37 6 35 15 L33 25 L34 8 C34 0 24 0 24 9 L23 24 L22 11 C22 4 14 5 14 13 L15 23Z" fill="currentColor" stroke="${d}" stroke-width="2.4"/><path d="M30 48 C35 45 41 45 45 49 M27 56 C34 53 42 54 47 57" ${o}/><path d="M18 34 C21 37 24 37 27 34" ${o}/>`,
      dewLeaf: `<path d="M10 42 C12 21 31 8 55 6 C57 28 45 47 25 53 C19 54 14 50 10 42Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M12 44 C26 33 39 22 52 10" ${o}/><path d="M28 32 C25 36 25 40 28 43 M40 22 C37 26 37 30 40 33" fill="none" stroke="${h}" stroke-width="2.2" opacity=".8"/><path d="M6 57 C10 53 17 53 21 57 C18 62 11 62 6 57Z" fill="currentColor" stroke="${d}" stroke-width="2"/>`,
      shard: `<path d="M32 3 L40 21 L58 19 L45 34 L56 52 L37 45 L25 61 L21 41 L4 36 L21 25Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M32 13 L35 25 L32 39 L27 26Z" fill="${h}" opacity=".6"/><path d="M22 50 L26 42 M45 43 L40 36" ${o}/>`,
      cape: `<path d="M22 9 C27 3 37 3 42 9 L56 30 C53 40 51 51 53 60 C45 55 39 57 32 61 C25 57 19 55 11 60 C13 51 11 40 8 30Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M22 10 C27 16 37 16 42 10 M32 17 C30 30 29 43 32 59 M21 34 C23 42 25 48 29 54 M43 34 C41 42 39 48 35 54" ${o}/><circle cx="32" cy="13" r="4" fill="${h}" stroke="${d}" stroke-width="1.8"/>`,
      thornHeart: `<path d="M32 55 C22 47 8 36 9 22 C10 10 22 6 32 18 C42 6 54 10 55 22 C56 36 42 47 32 55Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M19 18 L12 13 L20 21 M43 12 L51 9 L44 18 M17 32 L9 34 L19 36 M46 30 L55 32 L46 36 M28 43 L22 51 L30 47 M38 42 L45 50 L36 48" fill="currentColor" stroke="${d}" stroke-width="2"/><path d="M23 21 C26 25 27 29 25 34" ${o}/>`,
      vine: `<path d="M12 58 C20 49 11 39 22 32 C32 26 25 16 37 10 C43 7 50 8 55 12" ${o} stroke-width="3.4"/><path d="M20 40 C10 39 10 29 19 26 C27 26 28 36 20 40Z M32 23 C25 17 31 7 41 8 C48 13 43 23 32 23Z M38 10 C35 3 43 -1 49 3 C53 8 47 15 38 10Z" fill="currentColor" stroke="${d}" stroke-width="2.1"/><path d="M18 49 L28 45 M24 29 L29 35 M21 55 L15 59" ${o}/>`,
      pocketWatch: `<path d="M32 17 C32 11 36 8 40 8 C44 8 46 11 46 7" ${o}/><path d="M28 17 L28 10 L36 10 L36 17" fill="currentColor" stroke="${d}" stroke-width="2"/><circle cx="32" cy="37" r="22" fill="currentColor" stroke="${d}" stroke-width="2.7"/><circle cx="32" cy="37" r="17" fill="none" stroke="${h}" stroke-width="2" opacity=".8"/><path d="M32 37 L32 25 M32 37 L41 42 M32 22 L32 25 M47 37 L44 37 M32 52 L32 49 M17 37 L20 37" ${o}/><circle cx="32" cy="37" r="2.8" fill="${h}"/><path d="M7 20 C0 26 1 36 6 41" ${o} opacity=".7"/>`,
      medal: `<path d="M20 4 L28 24 L36 24 L44 4 L37 4 L32 17 L27 4Z" fill="currentColor" stroke="${d}" stroke-width="2.4"/><path d="M18 26 L32 21 L46 26 L43 49 L32 59 L21 49Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M24 34 L32 29 L40 34 L37 45 L32 50 L27 45Z" fill="none" stroke="${h}" stroke-width="2"/><path d="M32 32 L34 38 L32 43 L30 38Z" fill="${h}"/>`,
      flask: `<path d="M26 5 L38 5 M28 5 L28 24 C15 28 9 39 13 50 C17 59 45 60 51 50 C56 39 49 28 37 24 L37 5" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M20 22 L44 22" ${o}/><ellipse cx="27" cy="44" rx="14" ry="10" fill="${h}" opacity=".38"/><path d="M25 14 L25 19 M22 36 C20 43 24 48 29 50" ${o}/><circle cx="36" cy="44" r="3" fill="${h}" opacity=".8"/>`,
      spyglass: `<path d="M7 42 L17 31 L48 7 L58 19 L27 44Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M14 37 L21 43 M22 30 L34 40 M33 22 L45 33" ${o}/><ellipse cx="52" cy="14" rx="8" ry="10" transform="rotate(40 52 14)" fill="${h}" opacity=".5" stroke="${d}" stroke-width="2.2"/><path d="M10 45 L5 55 M15 49 L12 60" ${o}/><path d="M25 32 L43 18" fill="none" stroke="${h}" stroke-width="2.4" opacity=".6"/>`,
      sprout: `<path d="M32 57 C28 42 14 31 9 20 C25 18 36 29 34 44 C40 30 48 15 58 9 C61 26 51 45 32 57Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M32 57 L32 33 M24 46 C20 37 16 29 13 24 M41 40 C46 30 52 20 55 15" ${o}/><circle cx="25" cy="51" r="3" fill="${h}"/><circle cx="38" cy="53" r="2.5" fill="${h}"/><path d="M22 59 L42 59" ${o} opacity=".6"/>`,
      scale: `<path d="M13 20 C25 4 47 4 56 20 C48 16 42 17 38 22 C34 27 30 28 26 24 C21 18 17 18 13 20Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M10 29 C21 20 38 21 49 31 C57 39 54 52 42 55 C28 58 17 50 14 41 C12 36 10 33 10 29Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M20 30 C24 39 32 45 42 46 M25 25 C31 32 38 36 48 36 M29 22 C33 27 37 30 42 31" ${o}/><path d="M20 51 C13 55 12 59 10 62" ${o}/>`,
      root: `<path d="M29 6 C19 13 16 24 20 31 C8 33 6 45 13 52 C10 58 13 62 17 61 M33 6 C35 17 40 23 38 34 C46 38 53 33 55 46 C56 53 52 56 46 53 M23 32 C31 36 36 43 32 55 M37 38 C30 44 28 48 29 58" ${o} stroke-width="3.2"/><path d="M19 25 C10 23 8 16 13 11 C21 11 25 17 19 25Z M39 24 C40 15 48 11 55 15 C53 23 46 28 39 24Z M25 38 C17 40 12 46 15 52 C23 51 28 45 25 38Z" fill="currentColor" stroke="${d}" stroke-width="2.1"/><path d="M23 45 L31 53 M43 42 L49 47" ${o}/>`,
      geode: `<path d="M6 39 C7 27 17 17 29 16 L34 27 L44 14 C53 21 58 32 57 43 C54 56 39 61 24 57 C13 53 6 47 6 39Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M26 22 L31 36 L24 48 L15 37Z M35 25 L45 22 L44 39 L36 44Z M26 48 L34 57 L36 46Z" fill="${h}" opacity=".55" stroke="${d}" stroke-width="1.8"/><path d="M9 40 C18 49 35 53 52 47" ${o} opacity=".65"/><path d="M50 12 L54 5 M54 21 L61 19" ${o} opacity=".55"/>`,
      stormCrown: `<path d="M8 46 L13 17 L23 30 L30 8 L38 28 L48 10 L56 46Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M10 51 L55 51 L53 59 L13 59Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M33 20 L26 33 L34 33 L29 46 L42 29 L34 29 L39 20Z" fill="${h}" stroke="${d}" stroke-width="1.8"/><circle cx="14" cy="47" r="2.2" fill="${h}"/><circle cx="49" cy="47" r="2.2" fill="${h}"/>`,
      trunkHeart: `<path d="M13 18 C17 8 25 6 32 11 C39 5 51 9 53 21 L50 49 C44 60 21 60 14 49Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><ellipse cx="32" cy="34" rx="13" ry="16" fill="${h}" opacity=".5" stroke="${d}" stroke-width="2"/><path d="M32 24 C28 30 29 40 34 47 M25 31 C24 36 25 41 28 45 M39 31 C42 37 40 42 38 44" ${o}/><path d="M32 11 C30 4 25 2 20 4 M36 9 C40 3 47 2 51 6" ${o}/><path d="M10 52 L18 58 M49 54 L56 49" ${o}/>`,
      briar: `<path d="M9 57 C21 50 13 37 24 30 C34 23 33 10 53 7" ${o} stroke-width="3.4"/><path d="M17 45 L8 41 L19 39 M23 32 L16 23 L27 27 M33 24 L27 13 L38 18 M42 15 L42 5 L48 13" fill="currentColor" stroke="${d}" stroke-width="2"/><path d="M46 27 C38 36 47 48 46 55 C44 50 34 38 46 27Z" fill="currentColor" stroke="${d}" stroke-width="2.2"/><circle cx="25" cy="40" r="3" fill="${h}"/>`,
      compass: `<path d="M32 5 L32 12 M15 17 L11 13 M49 17 L53 13" ${o}/><circle cx="32" cy="36" r="23" fill="currentColor" stroke="${d}" stroke-width="2.6"/><circle cx="32" cy="36" r="18" fill="none" stroke="${h}" stroke-width="1.8" opacity=".7"/><path d="M32 36 L42 24 L36 36 L32 36 L22 48 L28 36Z" fill="${h}" stroke="${d}" stroke-width="1.6"/><path d="M32 15 L35 21 L29 21Z M32 57 L35 51 L29 51Z M11 36 L17 39 L17 33Z M53 36 L47 39 L47 33Z" fill="${h}"/><circle cx="32" cy="36" r="2.5" fill="${d}"/>`,
      twinMeteor: `<path d="M9 13 C19 18 25 27 32 37" ${o} stroke-width="4"/><path d="M15 36 C27 32 35 37 40 47" ${o} stroke-width="3"/><path d="M38 10 C46 7 55 11 58 20 C57 29 48 34 40 30 C33 25 32 16 38 10Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M25 41 C29 34 37 33 43 37 C48 44 43 54 35 55 C27 53 22 47 25 41Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M42 15 L49 17 L46 24 M31 45 L37 43 L36 50" ${o}/><circle cx="45" cy="22" r="2.6" fill="${h}"/><circle cx="36" cy="47" r="2.2" fill="${h}"/>`,
      hourglass: `<path d="M17 6 L47 6 L47 13 L36 31 L47 52 L47 58 L17 58 L17 52 L28 31 L17 13Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M17 6 L47 6 M17 58 L47 58 M20 13 L44 13 M22 52 L42 52" ${o}/><path d="M25 17 L39 17 L32 28Z M26 50 L38 50 L32 37Z" fill="${h}" opacity=".7"/><path d="M32 29 L32 36" ${o}/><path d="M45 25 C53 28 55 38 50 44" ${o} opacity=".65"/>`,
      everLeaf: `<path d="M32 59 C25 47 14 38 12 25 C26 21 36 30 32 59Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M32 59 C30 42 36 20 55 8 C59 31 48 50 32 59Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M32 59 L32 38 M21 31 C20 39 25 46 30 52 M42 47 C47 36 50 24 52 16" ${o}/><path d="M37 22 L41 22 L42 27 M46 19 L51 19" fill="none" stroke="${h}" stroke-width="2" opacity=".8"/><path d="M32 59 C35 61 38 61 41 58" ${o}/>`,
      horn: `<path d="M9 14 C7 36 19 54 41 59 C48 60 55 56 58 48 C45 54 33 45 29 32 C26 22 19 17 9 14Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M13 25 C19 26 24 30 26 36 M17 40 C23 38 28 41 32 46" ${o}/><ellipse cx="44" cy="51" rx="12" ry="7" transform="rotate(25 44 51)" fill="${h}" opacity=".5" stroke="${d}" stroke-width="2"/><circle cx="48" cy="24" r="6" fill="currentColor" stroke="${d}" stroke-width="2"/><path d="M36 10 L42 13 L38 19Z M48 10 L51 17 L56 14" fill="${h}" stroke="${d}" stroke-width="1.7"/>`,
      hood: `<path d="M10 58 C10 36 18 17 32 8 C46 17 54 36 54 58 C47 54 40 55 32 60 C24 55 17 54 10 58Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M19 47 C16 29 23 18 32 14 C41 18 48 29 45 47 C39 52 25 52 19 47Z" fill="${d}" opacity=".75"/><path d="M25 30 C28 27 30 27 33 29 M39 30 C36 27 34 27 31 29 M27 39 C31 43 35 43 39 39" fill="none" stroke="${h}" stroke-width="2.1" opacity=".6"/><path d="M12 54 C19 58 26 57 32 61 C38 57 45 58 52 54" fill="none" stroke="${h}" stroke-width="1.7" opacity=".35"/>`,
      budCrown: `<path d="M9 51 L12 24 L23 33 C22 19 28 9 32 4 C36 9 42 19 41 33 L52 24 L57 51Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M14 54 L53 54 L51 61 L16 61Z" fill="currentColor" stroke="${d}" stroke-width="2.4"/><path d="M32 30 C22 26 22 14 32 10 C42 14 42 26 32 30Z" fill="${h}" opacity=".55" stroke="${d}" stroke-width="2"/><path d="M20 45 L27 40 L32 46 L37 40 L45 45" ${o}/><circle cx="32" cy="49" r="3" fill="${h}"/>`,
      prism: `<path d="M30 7 L56 53 L8 53Z" fill="currentColor" stroke="${d}" stroke-width="2.7"/><path d="M30 14 L18 49 M30 14 L46 49 L22 35" fill="none" stroke="${h}" stroke-width="1.9" opacity=".75"/><path d="M5 27 L24 32 L4 38Z" fill="${h}" opacity=".55"/><path d="M39 31 L62 20 L59 28 L43 37Z" fill="${h}" opacity=".4"/><path d="M41 36 L59 45 L49 48Z" fill="${h}" opacity=".3"/>`,
      vineLoop: `<path d="M32 8 C48 8 57 20 55 33 C54 47 43 57 32 57 C19 57 9 47 9 34 C9 20 18 9 32 8Z" fill="none" stroke="${d}" stroke-width="5"/><path d="M32 8 C48 8 57 20 55 33 C54 47 43 57 32 57 C19 57 9 47 9 34 C9 20 18 9 32 8Z" fill="none" stroke="currentColor" stroke-width="3.2"/><path d="M28 14 C18 17 13 25 15 33 C18 26 24 21 32 20Z M46 21 C52 29 50 39 43 44 C43 35 42 29 36 24Z M20 46 C29 49 37 48 44 43 C34 44 27 39 23 33Z" fill="currentColor" stroke="${d}" stroke-width="2"/><circle cx="32" cy="31" r="4" fill="${h}"/><path d="M32 4 L32 9 M57 32 L61 32 M7 36 L2 36" ${o} opacity=".6"/>`,
      wingedHeart: `<path d="M32 56 C22 48 9 37 10 23 C11 11 23 7 32 19 C41 7 53 11 54 23 C55 37 42 48 32 56Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M10 28 C17 24 23 23 28 26 M11 36 C17 31 23 30 27 32 M54 28 C47 24 41 23 36 26 M53 36 C47 31 41 30 37 32" fill="none" stroke="${h}" stroke-width="2.2" opacity=".75"/><path d="M24 25 C27 31 26 37 32 43" ${o}/><path d="M40 25 C37 31 38 37 32 43" ${o}/>`,
      luckyClover: `<path d="M32 32 C20 24 7 17 12 7 C18 0 28 8 32 22 C36 8 46 0 52 7 C57 17 44 24 32 32Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M32 32 C20 38 6 36 9 26 C12 18 24 23 32 32Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M32 32 C44 38 58 36 55 26 C52 18 40 23 32 32Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M32 33 C32 44 30 52 26 60 C34 55 37 47 32 33Z" fill="currentColor" stroke="${d}" stroke-width="2.3"/><path d="M40 14 L49 9 M10 18 L16 25 M54 45 L61 41 M14 48 L19 44" fill="none" stroke="${h}" stroke-width="3" opacity=".9"/><circle cx="32" cy="30" r="3" fill="${h}"/>`,
      worldSeed: `<path d="M32 6 C42 17 52 29 47 45 C43 55 24 57 16 43 C8 29 21 16 32 6Z" fill="currentColor" stroke="${d}" stroke-width="2.7"/><path d="M32 16 C36 25 39 34 33 48 M27 22 C22 29 22 36 26 43" ${o}/><path d="M32 6 C32 13 34 18 39 21 M30 7 C25 12 21 16 18 20 M35 16 C39 13 43 11 46 12" ${o}/><circle cx="27" cy="34" r="3.2" fill="${h}" opacity=".8"/><circle cx="37" cy="43" r="2.2" fill="${h}" opacity=".7"/>`,
      amberOrb: `<path d="M13 27 C14 13 29 4 43 8 C54 12 59 26 54 40 C50 53 36 61 23 55 C12 51 10 39 13 27Z" fill="currentColor" stroke="${d}" stroke-width="2.7"/><path d="M20 23 C24 15 35 13 43 18" fill="none" stroke="${h}" stroke-width="3.2" opacity=".7"/><path d="M27 44 C30 37 42 36 47 42 C49 49 42 53 35 52 C29 51 25 49 27 44Z" fill="${d}" opacity=".7"/><path d="M32 38 L29 47 L33 50 L39 46 L37 40Z" fill="${h}" opacity=".65"/><path d="M18 37 L22 39 M45 24 L48 28" ${o}/>`,
      coin: `<circle cx="32" cy="35" r="23" fill="currentColor" stroke="${d}" stroke-width="2.7"/><circle cx="32" cy="35" r="18" fill="none" stroke="${h}" stroke-width="1.8" opacity=".7"/><rect x="25" y="28" width="14" height="14" rx="2" fill="${d}"/><path d="M26 11 C24 5 30 2 32 7 C34 2 40 5 38 11" ${o}/><path d="M11 54 L8 61 M53 54 L57 61" ${o}/><circle cx="32" cy="35" r="23" fill="none" stroke="${d}" stroke-width="2.2" stroke-dasharray="2 4" opacity=".4"/>`,
      windChime: `<path d="M32 5 L32 21 M20 22 C20 16 44 16 44 22" ${o}/><path d="M21 19 L43 19 L42 33 L22 33Z" fill="currentColor" stroke="${d}" stroke-width="2.3"/><path d="M23 34 L23 56 C20 59 27 61 27 56 L27 34 M31 34 L31 50 C28 53 36 55 35 50 L35 34 M39 34 L39 58 C36 61 44 62 44 57 L43 34" fill="currentColor" stroke="${d}" stroke-width="2.2"/><path d="M32 33 L32 40 M24 24 L39 24" ${o}/><path d="M45 41 C54 42 55 49 51 54" ${o} opacity=".6"/>`,
      vest: `<path d="M18 10 L25 7 C29 14 35 14 39 7 L46 10 L54 22 L45 30 L42 59 L22 59 L19 30 L10 22Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M25 7 C25 19 30 24 32 29 C34 24 39 19 39 7 M32 29 L32 58" ${o}/><path d="M21 33 L25 34 L24 39 L20 38Z M43 33 L39 34 L40 39 L44 38Z" fill="${h}" opacity=".65" stroke="${d}" stroke-width="1.5"/><path d="M18 44 L24 47 L18 50 M46 44 L40 47 L46 50" fill="none" stroke="${h}" stroke-width="1.6" opacity=".6"/>`,
      runeLens: `<path d="M38 47 L56 58" ${o} stroke-width="4"/><circle cx="32" cy="31" r="22" fill="currentColor" stroke="${d}" stroke-width="2.6"/><circle cx="32" cy="31" r="16" fill="${h}" opacity=".2"/><path d="M32 14 L39 24 L49 31 L39 38 L32 48 L25 38 L15 31 L25 24Z" fill="none" stroke="${h}" stroke-width="2" opacity=".8"/><path d="M27 32 L32 26 L37 32 L32 38Z" fill="${h}" opacity=".85" stroke="${d}" stroke-width="1.6"/><path d="M17 14 C24 7 37 6 45 12" fill="none" stroke="${h}" stroke-width="1.8" opacity=".5"/>`,
      meteorCore: `<path d="M16 15 C27 7 44 9 53 21 C61 35 52 51 39 57 C26 61 12 51 10 38 C9 28 10 21 16 15Z" fill="currentColor" stroke="${d}" stroke-width="2.8"/><path d="M19 25 C26 24 29 31 27 37 C24 43 19 45 18 53 M35 17 C38 27 44 30 47 40 C48 46 40 52 34 51" ${o}/><path d="M30 24 L36 31 L32 39 L39 44" fill="none" stroke="${h}" stroke-width="2.3" opacity=".8"/><path d="M49 13 L55 6 M53 19 L61 16" ${o} opacity=".6"/>`,
      bell: `<path d="M25 12 C20 8 22 4 32 4 C42 4 44 8 39 12" ${o}/><path d="M18 20 C22 13 42 13 46 20 L50 42 C54 48 56 51 55 54 L9 54 C8 51 10 48 14 42Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M15 44 C24 48 40 48 49 44" ${o}/><circle cx="32" cy="58" r="5" fill="currentColor" stroke="${d}" stroke-width="2.3"/><path d="M27 22 C26 29 24 36 22 40" fill="none" stroke="${h}" stroke-width="2.4" opacity=".5"/><path d="M16 52 L48 52" ${o} opacity=".6"/>`,
      bloodVine: `<path d="M32 57 C21 47 8 34 11 20 C14 8 25 8 32 22 C39 8 50 8 53 20 C56 34 43 47 32 57Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M14 23 C20 25 24 30 25 36 M50 23 C44 25 40 30 39 36 M22 40 C27 39 30 42 32 46 M42 40 C37 39 34 42 32 46" ${o}/><circle cx="31" cy="51" r="5" fill="${h}" opacity=".8" stroke="${d}" stroke-width="1.6"/><path d="M28 33 L32 30 L36 33" ${o}/>`,
      prismCrown: `<path d="M8 49 L13 18 L23 32 L32 6 L41 32 L51 18 L56 49Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M13 55 L51 55 L49 62 L15 62Z" fill="currentColor" stroke="${d}" stroke-width="2.4"/><path d="M32 19 L23 37 L32 32 L41 37Z" fill="${h}" opacity=".6"/><path d="M32 40 L27 49 L32 46 L37 49Z" fill="${h}" opacity=".6"/><path d="M9 24 L3 18 M55 24 L61 18 M8 34 L2 31 M56 34 L62 31" fill="none" stroke="${h}" stroke-width="2" opacity=".55"/>`,
      flameFeather: `<path d="M11 57 C17 42 28 24 53 6 C53 21 50 35 40 44 C34 50 23 51 20 58Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M12 57 C20 45 32 33 48 18 M26 40 C20 39 18 32 20 27 C27 29 32 33 32 38 M37 29 C43 31 48 27 50 21 C43 19 38 21 34 24" fill="none" stroke="${h}" stroke-width="2.4" opacity=".8"/><path d="M9 52 L4 48 L10 47 M17 39 L12 33 L19 34" fill="currentColor" stroke="${d}" stroke-width="1.9"/>`,
      emberEgg: `<path d="M32 5 C43 5 54 22 54 38 C54 51 44 59 32 59 C20 59 10 51 10 38 C10 22 21 5 32 5Z" fill="currentColor" stroke="${d}" stroke-width="2.7"/><path d="M23 26 L30 32 L25 39 L34 45 L30 55 M39 19 L37 29 L44 35 L42 46" ${o}/><path d="M28 37 L34 39 L31 46 L37 47 L32 55" fill="none" stroke="${h}" stroke-width="2.1" opacity=".8"/><circle cx="31" cy="22" r="4" fill="${h}" opacity=".5"/>`,
      thornMail: `<path d="M19 11 L26 7 C29 15 35 15 38 7 L45 11 L57 23 L49 33 L44 30 L43 58 L21 58 L20 30 L15 33 L7 23Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M26 16 C27 26 32 32 32 40 C32 32 37 26 38 16 M32 36 L32 58" ${o}/><path d="M14 24 L7 15 L18 20 M50 24 L57 15 L46 20 M18 45 L10 49 L20 50 M46 45 L54 49 L44 50 M26 57 L21 62 L30 59 M38 57 L43 62 L34 59" fill="currentColor" stroke="${d}" stroke-width="2"/><circle cx="32" cy="26" r="3" fill="${h}"/>`,
      honeyPot: `<path d="M22 14 L42 14 L39 22 C51 25 55 39 50 50 C46 59 18 59 14 50 C9 39 13 25 25 22Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M19 13 C23 9 41 9 45 13 L46 19 C39 22 25 22 18 19Z" fill="${h}" opacity=".75" stroke="${d}" stroke-width="2.2"/><path d="M22 28 C26 33 25 38 21 43 M31 26 C36 34 31 43 37 47" fill="none" stroke="${h}" stroke-width="2" opacity=".65"/><path d="M27 50 C27 45 37 45 37 50 C37 54 27 54 27 50Z" fill="${h}" opacity=".7"/><path d="M46 10 C50 4 57 4 59 9 C55 10 52 13 50 16Z" fill="currentColor" stroke="${d}" stroke-width="1.8"/>`,
      scroll: `<path d="M14 9 C16 5 22 5 23 10 L23 55 C21 59 15 59 14 54Z" fill="currentColor" stroke="${d}" stroke-width="2.3"/><path d="M23 12 L41 9 L45 51 L23 55Z" fill="${h}" opacity=".25" stroke="${d}" stroke-width="2.4"/><path d="M23 12 C28 15 36 14 41 9 M23 55 C28 58 40 55 45 51" ${o}/><path d="M44 12 C54 9 57 16 51 21 L55 49 C55 56 47 58 43 53Z" fill="currentColor" stroke="${d}" stroke-width="2.3"/><path d="M30 22 L39 21 M30 29 L39 28 M31 37 L40 36 M31 44 L40 43" ${o}/><circle cx="37" cy="46" r="6" fill="currentColor" stroke="${d}" stroke-width="1.8"/><path d="M37 41 L39 46 L37 51 L35 46Z" fill="${h}"/>`,
      flute: `<path d="M8 57 L53 15 L57 20 L15 61Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><ellipse cx="54" cy="17" rx="5" ry="7" transform="rotate(-35 54 17)" fill="${h}" opacity=".45" stroke="${d}" stroke-width="2"/><circle cx="40" cy="25" r="2.6" fill="${d}"/><circle cx="32" cy="32" r="2.6" fill="${d}"/><circle cx="24" cy="40" r="2.6" fill="${d}"/><path d="M12 53 C4 52 4 43 8 40 M19 48 C19 56 11 57 8 53" fill="none" stroke="${d}" stroke-width="2.2"/><path d="M13 49 L44 20" fill="none" stroke="${h}" stroke-width="1.6" opacity=".5"/>`,
      glassFeather: `<path d="M11 57 C17 43 30 23 55 6 C56 26 45 45 24 54Z" fill="currentColor" fill-opacity=".45" stroke="${d}" stroke-width="2.6"/><path d="M10 58 C21 45 34 29 51 12 M25 37 L19 34 M31 30 L25 25 M38 22 L34 16 M25 39 L32 43 M32 31 L39 36 M39 22 L46 26" fill="none" stroke="${h}" stroke-width="2" opacity=".85"/><path d="M16 46 L21 51 L26 43" fill="none" stroke="${h}" stroke-width="1.6" opacity=".8"/><path d="M47 38 L52 35 L51 43Z" fill="${h}" opacity=".6"/>`,
      book: `<path d="M6 14 C16 9 26 11 32 18 C38 11 48 9 58 14 L58 51 C47 47 39 48 32 56 C25 48 17 47 6 51Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M32 18 L32 56 M11 20 C17 17 24 18 28 22 M11 28 C18 25 24 27 28 30 M36 22 C41 18 47 17 53 20 M36 30 C41 26 47 25 53 28" ${o}/><path d="M18 35 L24 37 L20 43 L15 40Z M43 36 L49 34 L50 41 L45 43Z" fill="${h}" opacity=".75"/><path d="M32 6 L32 12" ${o}/>`,
      eclipseLens: `<path d="M6 23 L54 8 L59 46 L14 60Z" fill="currentColor" fill-opacity=".5" stroke="${d}" stroke-width="2.7"/><circle cx="32" cy="33" r="12" fill="${d}"/><path d="M32 21 C39 23 43 29 43 33 C39 29 35 27 27 28 C20 29 19 40 30 44 C20 42 20 25 32 21Z" fill="${h}"/><path d="M11 25 L50 14 M15 53 L54 40" fill="none" stroke="${h}" stroke-width="1.8" opacity=".55"/><path d="M47 8 L53 4 M54 48 L60 45" ${o} opacity=".65"/>`,
      stoneArmor: `<path d="M20 10 L28 5 C30 13 36 13 38 5 L46 10 L57 23 L48 33 L44 29 L43 57 L21 57 L20 29 L14 33 L7 23Z" fill="currentColor" stroke="${d}" stroke-width="2.7"/><path d="M26 13 L36 22 L31 31 L40 39 L34 52 M17 24 L23 26 L20 30 M48 26 L41 29 M27 47 L37 50" ${o} stroke-width="2.2"/><path d="M28 17 L33 20 L29 25 M33 35 L37 37" fill="none" stroke="${h}" stroke-width="2" opacity=".6"/><circle cx="32" cy="26" r="3.2" fill="${d}"/><path d="M16 39 L18 39 M46 41 L48 41" fill="none" stroke="${h}" stroke-width="3"/>`,
      tortoise: `<path d="M14 29 C16 13 30 7 38 10 C49 13 55 25 52 37 C46 48 25 51 16 42Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M31 14 L42 19 L43 31 L32 38 L21 32 L21 21Z M21 32 L11 39 L10 47 L21 43Z M43 31 L53 39 L54 47 L44 43Z" fill="none" stroke="${h}" stroke-width="2" opacity=".8"/><path d="M51 34 C59 31 62 36 56 41 L50 44Z" fill="currentColor" stroke="${d}" stroke-width="2.2"/><path d="M21 43 L17 54 L25 51 L29 45 M42 45 L48 53 L51 48 L47 43 M16 34 C7 27 3 16 11 10 C18 7 23 17 18 25" ${o}/>`,
      treasureBowl: `<path d="M7 23 C15 17 49 17 57 23 L51 46 C46 57 18 57 13 46Z" fill="currentColor" stroke="${d}" stroke-width="2.6"/><path d="M11 28 C22 32 42 32 53 28 M18 46 L17 59 L28 53 M46 46 L47 59 L36 53" ${o}/><path d="M18 20 L25 9 L31 19 L38 6 L45 19 L52 13 L48 23Z" fill="${h}" opacity=".7" stroke="${d}" stroke-width="2"/><circle cx="27" cy="37" r="3.4" fill="${h}"/><circle cx="38" cy="41" r="2.6" fill="${h}"/><circle cx="45" cy="34" r="2" fill="${h}"/>`,
      shackles: `<path d="M12 24 C13 8 37 6 39 23 L38 39 C36 50 16 49 14 37Z" fill="none" stroke="${d}" stroke-width="7"/><path d="M12 24 C13 8 37 6 39 23 L38 39 C36 50 16 49 14 37Z" fill="none" stroke="currentColor" stroke-width="4"/><path d="M45 26 C56 20 60 33 54 45 L43 58 L34 54 L46 41 C44 35 45 31 48 29Z" fill="currentColor" stroke="${d}" stroke-width="2.5"/><path d="M24 26 C23 32 22 37 24 42 M28 25 C27 31 27 34 28 38" fill="none" stroke="${h}" stroke-width="2" opacity=".6"/><path d="M49 14 L55 9 M54 18 L61 17" fill="none" stroke="${h}" stroke-width="2.4" opacity=".7"/>`
    };
    const inner = S[item.art] || S.pebble;
    return `<svg class="item-art ${size || 'small'}" viewBox="0 0 64 64" role="img" aria-label="${item.name}" style="color:${item.color}">${inner}</svg>`;
  }
  function fmtStatValue(key, v, run) {
    const n = round1(v);
    if (key === 'maxHp') return B.fmtHp(run.maxHp);
    if (key === 'crit' || key === 'critDmg' || key === 'dodge' || key === 'lifesteal') return `${n}%`;
    if (key === 'damage' || key === 'attackSpeed' || key === 'speed' || key === 'range' || key === 'harvest') return `${v > 0 ? '+' : ''}${n}%`;
    if (key === 'regen') return `${v > 0 ? '+' : ''}${n}/秒`;
    return `${v > 0 ? '+' : ''}${n}`;
  }

  /* ---------------- 地图小缩略图（五幅世界共用） ---------------- */
  let mapPreviewSeq = 0;
  function mapPreviewSvg(mapId) {
    const pal = B.BIOMES[mapId] || B.BIOMES.meadow;
    const id = 'mp' + (++mapPreviewSeq);
    let art = '';
    if (mapId === 'meadow') {
      art = `<circle cx="107" cy="16" r="11" fill="#ffe9a6" opacity=".72"/>
        <path d="M0 47Q32 29 68 44Q102 30 140 47V70H0Z" fill="#0a2b26" opacity=".88"/>
        <path d="M0 57Q42 44 86 54Q114 48 140 57V70H0Z" fill="#061918"/>
        <g stroke="#061713" stroke-width="1.7"><path d="M31 64V51" stroke="#e6d3ae" stroke-width="4"/><path d="M18 51Q31 28 44 51Q31 57 18 51Z" fill="#f6be64"/><path d="M96 65V54" stroke="#dcc8a8" stroke-width="3"/><path d="M86 54Q96 37 106 54Q96 59 86 54Z" fill="#e78d72"/></g>
        <circle cx="57" cy="51" r="1.5" fill="#ffe797"/><circle cx="78" cy="44" r="1.3" fill="#9affd8"/><circle cx="123" cy="39" r="1.5" fill="#ffe797"/>`;
    } else if (mapId === 'grove') {
      art = `<circle cx="25" cy="19" r="15" fill="#7f6de8" opacity=".15"/>
        <path d="M0 57Q34 40 75 55Q108 45 140 56V70H0Z" fill="#0d0e2a" opacity=".86"/>
        <g stroke="#07091b" stroke-width="1.7"><path d="M103 65V40" stroke="#c4bbe9" stroke-width="5"/><path d="M76 45Q103 5 131 45Q104 53 76 45Z" fill="#7463e9"/><path d="M90 33l4-5 5 4M109 27l4 3 3-5M117 40l4 2 2-4" fill="#baf7ff" stroke="none"/></g>
        <path d="M23 64L32 23L42 61Z" fill="#75d5f0" opacity=".9"/><path d="M39 64L48 34L56 64Z" fill="#ab88ef" opacity=".84"/><path d="M12 64L20 40L28 64Z" fill="#9874df" opacity=".8"/>
        <circle cx="61" cy="23" r="1.6" fill="#ccfcff"/><circle cx="68" cy="46" r="1.2" fill="#b299ff"/><circle cx="15" cy="15" r="1.4" fill="#b8eaff"/>`;
    } else if (mapId === 'ember') {
      art = `<circle cx="110" cy="17" r="18" fill="#ff9f66" opacity=".18"/>
        <path d="M0 56L22 42L46 52L72 36L100 52L124 40L140 51V70H0Z" fill="#1c1017"/>
        <g stroke="#170c12" stroke-width="1.7"><path d="M29 65L34 22L41 37L44 65Z" fill="#695158"/><path d="M58 65L64 28L69 44L72 65Z" fill="#4a3c46"/><path d="M101 65L107 15L114 37L118 65Z" fill="#7a5b5e"/></g>
        <path d="M106 32L109 43L105 51M34 41L38 50L33 56" fill="none" stroke="#ffb360" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M0 62Q38 55 76 64Q112 57 140 63V70H0Z" fill="#0d0a11" opacity=".85"/>`;
    } else if (mapId === 'lake') {
      art = `<circle cx="108" cy="16" r="13" fill="#e6fbff" opacity=".65"/>
        <g fill="none" stroke="#9ae8ff" stroke-width="1.2" opacity=".5"><path d="M8 48Q33 43 58 48"/><path d="M65 57Q94 51 132 57"/><path d="M19 60Q46 55 72 60"/><path d="M87 39Q107 35 128 40"/></g>
        <g stroke="#06131a" stroke-width="1.6"><path d="M81 50L99 29L118 50Q99 44 81 50Z" fill="#3d8c9d"/><path d="M87 50V60M112 50V60" stroke="#bb5d4c" stroke-width="2.6"/><path d="M80 62H119" stroke="#718696" stroke-width="3"/></g>
        <g stroke="#06131a" stroke-width="1.5"><path d="M35 63V51" stroke="#a1b5c0" stroke-width="4"/><path d="M27 51H43L40 42H30Z" fill="#6d8593"/><circle cx="35" cy="46" r="2.6" fill="#ffe38a" stroke="none"/></g>
        <ellipse cx="63" cy="47" rx="7" ry="3.2" fill="#2e8e83" opacity=".9"/><ellipse cx="66" cy="63" rx="9" ry="3.5" fill="#2b7e78"/><circle cx="62" cy="45" r="2" fill="#ffbdcb"/>`;
    } else {
      art = `<g fill="#e4e7ff" opacity=".7"><circle cx="15" cy="15" r="1.4"/><circle cx="43" cy="12" r="1"/><circle cx="71" cy="18" r="1.6"/><circle cx="128" cy="12" r="1.1"/><circle cx="87" cy="9" r="1"/><circle cx="24" cy="29" r="1"/></g>
        <ellipse cx="115" cy="62" rx="40" ry="7" fill="#d9d4ff" opacity=".15"/><ellipse cx="27" cy="65" rx="39" ry="6" fill="#ffd6df" opacity=".13"/>
        <g stroke="#070a1c" stroke-width="1.6"><path d="M66 62V30Q87 7 108 30V62H99V35Q87 20 75 35V62Z" fill="#979dca"/><path d="M73 34Q87 23 101 34" fill="none" stroke="#b9daff" stroke-width="2.2"/></g>
        <g stroke="#070a1c" stroke-width="1.4"><path d="M22 64V35L35 38V64Z" fill="#c3c4e5"/><path d="M42 64V46L51 49V64Z" fill="#8389ba"/></g>
        <circle cx="87" cy="44" r="7" fill="#a6c7ff" opacity=".33"/><path d="M87 36l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffe19b" opacity=".9"/>`;
    }
    return `<svg viewBox="0 0 140 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.top}"/><stop offset="1" stop-color="${pal.bottom}"/></linearGradient></defs>
      <rect width="140" height="70" fill="url(#${id})"/>${art}
    </svg>`;
  }

  function statDeltaHtml(stats) {
    return B.STAT_ORDER.filter(k => stats[k]).map(k => {
      const m = B.STAT_META[k], v = Math.round((k === 'maxHp' ? stats[k] / B.HP_UNIT : stats[k]) * 10) / 10;
      const cls = v > 0 ? 'val-pos' : 'val-neg';
      return `<span class="${cls}">${m.name} ${v > 0 ? '+' : ''}${v}${m.unit}</span>`;
    }).join(' <em>·</em> ');
  }

  class App {
    constructor() {
      this.game = null;
      this.selectedChar = 'aya';
      this.selectedChar2 = 'lili';
      this.selectedDiff = 'normal';
      this.selectedMap = 'meadow';
      this.selectedMode = 'adventure';
      this.guardSelectedTower = 'arrow';
      this.setupOpen = false;
      this.setupFrom = 'home';
      this.guideOpen = false;
      this.codexOpen = false;
      this.codexTab = 'weapons';
      this.buildOpen = false;
      this._bannerTimer = null;
      this._audioUnlocked = false;
      this._hud = {};
      this._lastHudInv = '';
      this._lastAvatarId = '';
      this._toasts = [];
    }

    init() {
      this.ui = {};
      const ids = [
        'game-canvas', 'game-canvas-3d', 'view3d-overlay', 'hud', 'hud-avatar', 'hud-name', 'hud-level', 'hud-wave-kills',
        'hud-hp-fill', 'hud-hp-text', 'hud-xp-fill', 'hud-xp-text', 'hud-gold', 'hud-shield', 'hud-mechanics',
        'hud-wave', 'hud-wave-total', 'hud-biome', 'hud-hazard', 'hud-timer', 'hud-wave-fill', 'btn-hud-build', 'btn-hud-sound', 'btn-pause',
        'hud-crystals', 'hud-crystal-count', 'hud-guard', 'hud-core-fill', 'hud-core-text', 'hud-guard-lines',
        'boss-bar', 'boss-name', 'boss-hp-text', 'boss-fill', 'hud-inventory', 'hud-items',
        'dash-pill', 'dash-text', 'dash-bar', 'wave-banner', 'banner-kicker', 'banner-title', 'banner-sub',
        'screen-home', 'btn-start', 'btn-guard', 'btn-guide', 'btn-codex', 'btn-home-sound', 'home-best-wave', 'home-wins', 'home-runs', 'home-kills', 'home-guard-best',
        'screen-setup', 'btn-setup-back', 'btn-setup-guide', 'btn-setup-codex', 'diff-desc', 'difficulty-options',
        'map-options', 'guard-map-pick', 'setup-kicker', 'map-desc', 'character-grid', 'setup-picked-name', 'setup-picked-weapon', 'setup-picked-diff', 'setup-picked-map', 'btn-embark', 'btn-embark-label',
        'screen-shop', 'shop-cleared', 'shop-next', 'shop-summary', 'shop-gold', 'shop-cards',
        'shop-inv-count', 'shop-inventory', 'btn-heal', 'heal-label', 'heal-price', 'btn-reroll', 'reroll-price',
        'btn-next-wave', 'next-wave-label', 'btn-shop-build', 'shop-level', 'shop-stats', 'shop-resonance', 'shop-items-count', 'shop-items',
        'screen-levelup', 'levelup-level', 'levelup-pending', 'levelup-subtitle', 'levelup-cards',
        'screen-pause', 'btn-resume', 'btn-pause-build', 'btn-pause-guide', 'btn-pause-sound', 'btn-pause-quality', 'btn-pause-view', 'btn-abandon',
        'screen-end', 'end-shell', 'end-mark', 'end-kicker', 'end-title', 'end-sub', 'end-character', 'end-stats',
        'btn-retry', 'btn-again', 'btn-change', 'btn-home', 'guide-modal', 'guide-sections', 'guide-controls',
        'codex-modal', 'codex-body', 'codex-sub', 'build-modal', 'build-body', 'build-sub', 'build-meta',
        'screen-guard', 'guard-wave', 'guard-sub', 'guard-crystals', 'btn-guard-build', 'guard-lines', 'guard-threat', 'btn-guard-shop',
        'guard-tower-shop', 'guard-slots', 'guard-hint', 'btn-guard-start', 'guard-start-label', 'toast-stack'
      ];
      for (const id of ids) this.ui[id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = $(id);
      this.ui.canvas = $('game-canvas');
      this.ui.gameCanvas3d = $('game-canvas-3d');
      this.ui.view3dOverlay = $('view3d-overlay');
      this.elHud = this.ui.hud;

      this.buildGuide();
      this.buildDiffs();
      this.buildMaps();
      this.buildChars();
      this.updateCodexMeta();
      this.game = new B.Game(this.ui.canvas, {
        onState: (s, g) => this.onState(s, g),
        onHud: (g) => this.updateHud(g),
        onBanner: (title, sub, type) => this.showBanner(title, sub, type),
        onToast: (msg, type) => this.showToast(msg, type)
      });
      if (B.View3D) {
        try { this.view3d = new B.View3D(this.game, this.ui); this.game.view3d = this.view3d; }
        catch (err) { console.warn('[view3d] init failed', err); this.view3d = null; }
      } else { this.view3d = null; }
      const meta = this.game.meta;
      this.selectedChar = B.CHAR_BY_ID[meta.lastChar] ? meta.lastChar : 'aya';
      this.selectedDiff = B.DIFF_BY_ID[meta.lastDiff] ? meta.lastDiff : 'normal';
      this.selectedMap = B.BIOMES[meta.lastMap] ? meta.lastMap : 'meadow';
      this.selectedChar = B.CHAR_BY_ID[this.selectedChar] ? this.selectedChar : 'aya';
      B.audio.setEnabled(meta.sound !== false);
      this.bindEvents();
      this.syncSelections();
      this.fitStage();
      window.addEventListener('resize', () => this.fitStage());
      this.refreshHome();
      this.updateSoundUI();
      this.updateQualityUI();
      this.onState(this.game.state, this.game);
      const unlockAudio = () => {
        if (this._audioUnlocked) return;
        this._audioUnlocked = true;
        if (this.game.meta.sound !== false) B.audio.resume();
      };
      window.addEventListener('pointerdown', unlockAudio);
      window.addEventListener('keydown', unlockAudio);
    }

    fitStage() {
      const scale = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
      document.documentElement.style.setProperty('--stage-scale', String(scale));
      if (this.game) this.game.setResolutionScale(scale);
    }

    /* ---------------- 静态内容构建 ---------------- */
    buildGuide() {
      this.ui.guideSections.innerHTML = B.GUIDE_SECTIONS.map(sec => `
        <section class="guide-section">
          <div class="guide-icon">${sec.icon}</div>
          <div><h3>${sec.title}</h3>${sec.lines.map(l => `<p>${l}</p>`).join('')}</div>
        </section>`).join('');
      this.ui.guideControls.innerHTML = B.CONTROLS.map(([key, text]) => `
        <div class="guide-control"><kbd>${key}</kbd><span>${text}</span></div>`).join('');
    }

    buildDiffs() {
      this.ui.difficultyOptions.innerHTML = B.DIFFICULTIES.map(d => `
        <button type="button" class="diff-btn" data-diff="${d.id}" style="--dc:${d.color}">
          <span class="diff-orb"></span><span class="diff-name">${d.name}</span><span class="diff-tag">${d.tag}</span>
        </button>`).join('');
    }

    buildMaps() {
      this.ui.mapOptions.innerHTML = B.MAP_IDS.map(id => {
        const m = B.BIOMES[id];
        return `<button type="button" class="map-btn" data-map="${id}" style="--mc:${m.line}" aria-pressed="false" title="${m.desc}">
          <span class="map-thumb">${mapPreviewSvg(id)}</span>
          <span class="map-btn-text"><b>${m.name}</b><i>${m.tag}</i></span>
        </button>`;
      }).join('');
    }

    updateCodexMeta() {
      const counts = { weapons: B.WEAPONS.length, items: B.ITEMS.length, worlds: B.MAP_IDS.length };
      for (const el of document.querySelectorAll('[data-codex-count]')) {
        const key = el.dataset.codexCount;
        if (counts[key] != null) el.textContent = String(counts[key]);
      }
      this.ui.codexSub.textContent = `收录 ${B.WEAPONS.length} 种武器、${B.ITEMS.length} 件奇物、${B.MAP_IDS.length} 幅世界——全部为萤野手记的实地记录。`;
    }

    buildChars() {
      this.ui.characterGrid.innerHTML = B.CHARACTERS.map((ch, i) => {
        return `<button type="button" class="char-card char-rail-card" data-char="${ch.id}" aria-pressed="false" title="${ch.blurb}" style="--accent:${ch.palette.accent};--c-body:${ch.palette.body};--c-dark:${ch.palette.dark};--c-light:${ch.palette.light}">
          <span class="char-rail-art">${avatarSvg(ch)}</span>
          <span class="char-rail-copy"><b>${ch.name}</b><small>${ch.title || ch.badge || ''}</small></span>
          <span class="char-rail-badge">${ch.badge || ''}</span>
        </button>`;
      }).join('');
      this.renderCharacterShowcase();
    }

    renderCharacterShowcase() {
      const host = document.getElementById('character-showcase');
      if (!host) return;
      const ch = B.CHAR_BY_ID[this.selectedChar] || B.CHARACTERS[0];
      const w = B.WEAPON_BY_ID[ch.weapon], sw = B.WEAPON_SCHOOLS[w.school];
      const chips = Object.entries(ch.stats).map(([k, v]) => { const m = B.STAT_META[k]; const shown = k === 'maxHp' ? (v / B.HP_UNIT).toFixed(1) : v; return `<span class="hc-stat"><i>${k === 'maxHp' ? '额外生命' : m.name}</i><b>${Number(shown) > 0 ? '+' : ''}${shown}${m.unit}</b></span>`; }).join('');
      const sk = ch.skill, tr = ch.trait;
      const aff = B.WEAPON_SCHOOLS[ch.affinity];
      host.style.setProperty('--ha', ch.palette.accent || '#ffe29a');
      host.style.setProperty('--hb', ch.palette.body || '#7ce6a0');
      host.style.setProperty('--hc', ch.palette.dark || '#175844');
      host.innerHTML = `
        <div class="hc-stage">
          <span class="hc-moon"></span><span class="hc-aura"></span>
          <div class="hc-portrait">${avatarSvg(ch)}</div>
          <div class="hc-identity"><span class="hc-kicker">芽斗士档案 · ${ch.title || ''}</span><h3>${ch.name}</h3><p class="hc-blurb">${ch.blurb || ch.style || ''}</p><div class="hc-stats"><span class="hc-stat"><i>基础生命</i><b>${B.BASE_HP_DISPLAY}.0</b></span>${chips}${aff ? `<span class="hc-stat hc-affinity"><i>本命流派</i><b>${aff.glyph} ${aff.name} · 伤害 +15%</b></span>` : ''}</div>${ch.ruleText ? `<p class="hc-rule"><i>✦</i>${ch.ruleText}</p>` : ''}</div>
          <div class="hc-weapon"><span class="hc-wicon">${iconOfWeapon(w.id)}</span><span><i>初始武器</i><b>${w.name}</b><small>${w.tag || ''}${sw ? ' · ' + sw.glyph + sw.name + '流派' : ''}</small></span></div>
        </div>
        ${sk ? `<article class="hc-skill active" aria-label="专属主动技能"><div class="hc-skill-head"><span class="hc-skill-emblem">${sk.name.slice(0,1)}</span><div><i>专属主动技能</i><h4>${sk.name}</h4></div><kbd>F</kbd><em>${sk.cd} 秒冷却</em></div><p>${sk.desc}</p><footer><span>技能钮 · 每波开场就绪</span><b>点击开始时可释放</b></footer></article>` : ''}
        ${tr ? `<article class="hc-skill passive" aria-label="固有被动技能"><div class="hc-skill-head"><span class="hc-skill-emblem">${tr.name.slice(0,1)}</span><div><i>固有被动技能</i><h4>${tr.name}</h4></div><kbd>固定</kbd></div><p>${tr.desc}</p><footer><span>芽斗士与生俱来的特性</span><b>不可替换 · 全程生效</b></footer></article>` : ''}`;
    }

    refreshHome() {
      const meta = this.game.meta;
      this.ui.homeBestWave.textContent = meta.bestWave > 0 ? `第 ${meta.bestWave} 波` : '尚未启程';
      this.ui.homeWins.textContent = fmtNum(meta.wins || 0);
      this.ui.homeRuns.textContent = fmtNum(meta.runs || 0);
      this.ui.homeKills.textContent = fmtNum(meta.totalKills || 0);
      this.ui.homeGuardBest.textContent = meta.guardBestWave > 0
        ? `第 ${meta.guardBestWave} / ${B.GUARD.totalWaves} 波${meta.guardBestStars > 0 ? ' · ' + '★'.repeat(meta.guardBestStars) : ''}`
        : '尚未启程';
      if (meta.lastChar && B.CHAR_BY_ID[meta.lastChar]) this.game.homeHeroId = meta.lastChar;
      const heroCard = document.getElementById('home-hero-card');
      if (heroCard) {
        const hero = B.CHAR_BY_ID[this.game.homeHeroId] || B.CHARACTERS[0], hw = B.WEAPON_BY_ID[hero.weapon];
        const sk = hero.skill, tr = hero.trait, sw = hw && B.WEAPON_SCHOOLS[hw.school];
        heroCard.style.setProperty('--ha', hero.palette.accent || '#ffe29a');
        heroCard.style.setProperty('--hb', hero.palette.body || '#7ce6a0');
        heroCard.innerHTML = `<span class="vhs-moon"></span><span class="vhs-rim"></span><div class="vhs-avatar">${B.avatarSvg(hero)}</div><div class="vhs-copy"><span class="vhs-kicker">上次同行 · 芽斗士档案</span><h2>${hero.name}<small>${hero.title || ''}</small></h2><p class="vhs-style">${hero.style || hero.blurb || ''}</p><div class="vhs-skillrow">${sk ? `<button class="vhs-skill active" type="button" data-vact="char"><i>专属主动 · ${sk.cd}s</i><b>${sk.name}</b><span>${sk.desc}</span></button>` : ''}${tr ? `<button class="vhs-skill passive" type="button" data-vact="char"><i>固有被动</i><b>${tr.name}</b><span>${tr.desc}</span></button>` : ''}</div><div class="vhs-weapon"><span class="vhs-wicon">${hw ? iconOfWeapon(hw.id) : ''}</span><span><i>初始武器</i><b>${hw ? hw.name : ''}</b><small>${hw ? hw.tag : ''}${sw ? ' · ' + sw.glyph + sw.name + '流派' : ''}</small></span></div></div>`;
      }
    }

    syncSelections() {
      for (const card of this.ui.characterGrid.querySelectorAll('.char-card')) {
        const on = card.dataset.char === this.selectedChar;
        card.classList.toggle('selected', on);
        card.setAttribute('aria-pressed', String(on));
      }
      for (const btn of this.ui.difficultyOptions.querySelectorAll('.diff-btn')) {
        const on = btn.dataset.diff === this.selectedDiff;
        btn.classList.toggle('selected', on);
        btn.setAttribute('aria-pressed', String(on));
      }
      for (const btn of this.ui.mapOptions.querySelectorAll('.map-btn')) {
        const on = btn.dataset.map === this.selectedMap;
        btn.classList.toggle('selected', on);
        btn.setAttribute('aria-pressed', String(on));
      }
      const ch = B.CHAR_BY_ID[this.selectedChar] || B.CHARACTERS[0];
      const w = B.WEAPON_BY_ID[ch.weapon];
      const d = B.DIFF_BY_ID[this.selectedDiff] || B.DIFFICULTIES[0];
      const guard = this.selectedMode === 'guard';
      const endless = this.selectedMode === 'endless';
      const coop = this.selectedMode === 'coop';
      const m = guard ? B.BIOMES[B.GUARD.mapId] : (B.BIOMES[this.selectedMap] || B.BIOMES.meadow);
      this.ui.screenSetup.classList.toggle('mode-guard', guard);
      this.ui.setupKicker.textContent = guard ? '三垣守卫 · 整备准备' : (endless ? '无尽试炼 · 无限波次' : (coop ? '本地双人 · 同屏合作' : '准备出发'));
      this.ui.btnEmbarkLabel.textContent = guard ? '进入守卫整备' : (endless ? '踏入无尽试炼' : (coop ? '与芽灵一起出发' : '踏入萤野'));
      this.ui.setupPickedName.textContent = ch.name;
      this.ui.setupPickedWeapon.textContent = `${w.name} · ${w.tag}`;
      this.ui.setupPickedDiff.textContent = d.name;
      this.ui.setupPickedMap.textContent = m.name;
      this.ui.diffDesc.textContent = d.desc;
      this.ui.mapDesc.textContent = guard
        ? '守住灵种与三道防线十五波。拾取灵晶，在整备中升级防线、修复或建造防护塔；战斗中只能依靠已有防线与塔。'
        : `${m.desc} ${m.modsText}。${endless ? '无尽试炼：没有终点波次，20波后每5波循环域主、每10波终焉首领，越深敌人越强。' : ''}${coop ? '本地双人：P1 用 WASD/空格/F；P2 用方向键走位、Enter/Numpad0 放专属技能并自动协攻。P2 有独立生命/倒地救援、角色、灵砂钱包、升级三选一与商店装备（商店顶部切换 P1/P2）。合作模式使用 2D 俯视。' : ''}`;
      const p2panel = document.getElementById('coop-p2-panel');
      if (p2panel) {
        p2panel.classList.toggle('hidden', !coop);
        if (coop) {
          if (!B.CHAR_BY_ID[this.selectedChar2]) this.selectedChar2 = (B.CHARACTERS.find(c => c.id !== ch.id) || B.CHARACTERS[0]).id;
          const opts = document.getElementById('coop-p2-options');
          if (opts) opts.innerHTML = B.CHARACTERS.map(c => `<button type="button" class="coop-p2-option ${c.id === this.selectedChar2 ? 'selected' : ''}" data-p2-char="${c.id}" title="${c.title || c.name} · ${B.WEAPON_BY_ID[c.weapon] ? B.WEAPON_BY_ID[c.weapon].name : ''}"><span>${avatarSvg(c)}</span><b>${c.name}</b></button>`).join('');
        }
      }
      this.game.homeHeroId = ch.id;
      this.renderCharacterShowcase();
    }

    updateSoundUI() {
      const on = this.game.meta.sound !== false;
      this.ui.btnHomeSound.textContent = on ? '♪ 声音：开' : '♪ 声音：关';
      this.ui.btnPauseSound.textContent = on ? '♪ 声音：开' : '♪ 声音：关';
      this.ui.btnHudSound.textContent = on ? '♪' : '×';
      this.ui.btnHudSound.classList.toggle('muted', !on);
      this.ui.btnHomeSound.classList.toggle('is-off', !on);
      this.ui.btnPauseSound.classList.toggle('is-off', !on);
    }

    toggleSound() {
      const next = !this.game.meta.sound;
      this.game.setSound(next);
      if (next) { B.audio.resume(); B.audio.sfx('click'); }
      this.updateSoundUI();
    }

    updateQualityUI() {
      const def = B.GRAPHICS[this.game.quality] || B.GRAPHICS.high;
      if (this.ui.btnPauseQuality) {
        this.ui.btnPauseQuality.textContent = `画质：${def.label}`;
        this.ui.btnPauseQuality.title = `${def.desc}；不影响战斗数值`;
      }
    }

    updateViewUI() {
      if (this.ui.btnPauseView) {
        this.ui.btnPauseView.textContent = this.view3d && this.view3d.active ? '视角：3D 第一人称' : '视角：2D 俯视';
        this.ui.btnPauseView.title = '冒险中按 V 切换 2D 俯视 / 3D 第一人称；3D 下点击画面锁定鼠标';
      }
    }

    toggleView3D() {
      if (!this.view3d) { this.showToast('当前环境不支持 3D 第一人称，继续使用 2D 俯视。', 'info'); return; }
      const st = this.game.state, run = this.game.run;
      if (!run || run.mode === 'guard' || run.mode === 'coop') { this.showToast('3D 第一人称开放于冒险与无尽单人模式；三垣守卫和本地双人芽灵使用 2D。', 'info'); return; }
      if (st !== 'wave' && st !== 'paused') { this.showToast('请在冒险战斗中或暂停时按 V 切换 3D 第一人称。', 'info'); return; }
      if (this.view3d.active) {
        this.view3d.deactivate();
        this.showToast('已切回 2D 俯视。', 'info');
      } else {
        const ok = this.view3d.activate();
        if (ok) {
          if (st === 'wave') this.view3d.lockPointer();
          this.showToast('3D 第一人称 · 萤光视线转头；1–6/滚轮选武器，按住左键主动攻击准星附近敌人；Esc 暂停，V 回 2D。', 'info');
        }
      }
      this.updateViewUI();
      B.audio.sfx('click');
    }

    openSettings() {
      if (!this.view3d) { this.showToast('当前环境未启用 3D；仍可使用 2D 俯视。', 'info'); return; }
      this.settingsOpen = true;
      $('settings-modal').classList.remove('hidden');
      this.syncSettingsUI();
      B.audio.sfx('click');
    }

    closeSettings() {
      this.settingsOpen = false;
      $('settings-modal').classList.add('hidden');
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    }

    syncSettingsUI() {
      if (!this.view3d) return;
      const s = this.view3d.settings;
      $('set-fov').value = s.fov; $('set-fov-value').textContent = `${Math.round(s.fov)}°`;
      $('set-sensitivity').value = s.sensitivity; $('set-sensitivity-value').textContent = `${Number(s.sensitivity).toFixed(2)}×`;
      $('set-shake').value = s.shake; $('set-shake-value').textContent = `${Math.round(s.shake * 100)}%`;
      $('set-quality').value = s.quality;
      $('set-crosshair').value = s.crosshair;
      $('set-crosshair-color').value = s.crosshairColor;
      $('set-invert').checked = !!s.invertY; $('set-bob').checked = !!s.bob;
      $('set-look-mode').value = s.lookMode || 'pointer';
      $('set-smoothing').checked = s.smoothing !== false;
      $('set-line-length').value = s.lineLength || 'medium';
      $('set-show-look-line').checked = s.showLookLine !== false;
    }

    applySettingsUI() {
      if (!this.view3d) return;
      this.view3d.setSettings({
        fov: Number($('set-fov').value), sensitivity: Number($('set-sensitivity').value), shake: Number($('set-shake').value),
        quality: $('set-quality').value, crosshair: $('set-crosshair').value, crosshairColor: $('set-crosshair-color').value,
        invertY: $('set-invert').checked, bob: $('set-bob').checked,
        lookMode: $('set-look-mode').value, smoothing: $('set-smoothing').checked,
        lineLength: $('set-line-length').value, showLookLine: $('set-show-look-line').checked
      });
      this.syncSettingsUI();
    }

    /* ---------------- 导航 ---------------- */
    openSetup(from, mode) {
      this.setupFrom = from || 'home';
      this.selectedMode = mode === 'guard' ? 'guard' : (mode === 'endless' ? 'endless' : (mode === 'coop' ? 'coop' : 'adventure'));
      this.setupOpen = true;
      this.ui.screenHome.classList.remove('active');
      this.ui.screenEnd.classList.remove('active');
      this.ui.screenSetup.classList.add('active');
      this.syncSelections();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      B.audio.sfx('click');
    }

    backFromSetup() {
      this.setupOpen = false;
      B.audio.sfx('click');
      if (this.setupFrom === 'end' && this.game.state === 'end') {
        this.game.abandonRun();
      } else {
        this.ui.screenSetup.classList.remove('active');
        this.ui.screenHome.classList.add('active');
        this.refreshHome();
      }
    }

    embark() {
      B.audio.resume();
      B.audio.sfx('click');
      this.setupOpen = false;
      if (this.selectedMode === 'guard') this.game.startRun(this.selectedChar, this.selectedDiff, B.GUARD.mapId, 'guard');
      else if (this.selectedMode === 'endless') this.game.startRun(this.selectedChar, this.selectedDiff, this.selectedMap, 'endless');
      else if (this.selectedMode === 'coop') this.game.startRun(this.selectedChar, this.selectedDiff, this.selectedMap, 'coop', this.selectedChar2);
      else this.game.startRun(this.selectedChar, this.selectedDiff, this.selectedMap);
    }

    openGuide() {
      if (this.codexOpen) this.closeCodex();
      this.guideOpen = true;
      this.ui.guideModal.classList.remove('hidden');
      B.audio.sfx('click');
    }

    closeGuide() {
      this.guideOpen = false;
      this.ui.guideModal.classList.add('hidden');
      B.audio.sfx('click');
    }

    openCodex(tab) {
      if (this.guideOpen) { this.guideOpen = false; this.ui.guideModal.classList.add('hidden'); }
      this.codexOpen = true;
      this.ui.codexModal.classList.remove('hidden');
      this.setCodexTab(tab || this.codexTab || 'weapons');
      B.audio.sfx('click');
    }

    closeCodex() {
      this.codexOpen = false;
      this.ui.codexModal.classList.add('hidden');
      B.audio.sfx('click');
    }

    toggleWish(setId) {
      const game = this.game, run = game.run;
      if (!run || game.state !== 'shop' || !B.ITEM_SETS[setId]) return;
      const next = run.wishSet === setId ? null : setId;
      run.wishSet = next;
      if (next) {
        this.showToast(`已祈愿「${B.ITEM_SETS[next].name}」：之后刷新的货架必出该套系奇物。`, 'merge');
        B.audio.sfx('merge');
      } else {
        this.showToast('已取消套系祈愿。', 'info');
        B.audio.sfx('click');
      }
      this.renderShop();
    }

    setCodexTab(tab) {
      if (!['weapons', 'items', 'worlds'].includes(tab)) tab = 'weapons';
      this.codexTab = tab;
      for (const b of this.ui.codexModal.querySelectorAll('.codex-tab')) {
        const on = b.dataset.codexTab === tab;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      }
      if (tab === 'weapons') this.ui.codexBody.innerHTML = this.codexWeaponsHtml();
      else if (tab === 'items') this.ui.codexBody.innerHTML = this.codexItemsHtml();
      else this.ui.codexBody.innerHTML = this.codexWorldsHtml();
      this.ui.codexBody.scrollTop = 0;
    }

    codexWeaponsHtml() {
      const typeNames = { ranged: '远程', melee: '近战', orbit: '环绕', aura: '光环' };
      return `<div class="codex-weapons-grid">` + B.WEAPONS.map(w => {
        const nums = B.weaponNumbers(w, 0);
        const rangeLabel = w.type === 'orbit' ? '环绕半径' : (w.type === 'aura' ? '光环半径' : '射程');
        return `<article class="codex-weapon" style="--wc:${w.color}">
          <div class="codex-weapon-icon">${iconOfWeapon(w.id)}</div>
          <div class="codex-weapon-main">
            <div class="codex-weapon-head"><h3>${w.name}</h3><span class="codex-type">${typeNames[w.type] || '武器'} · ${w.tag}</span></div>
            <p>${w.desc}</p>
            <div class="codex-weapon-meta">
              <span>伤害 <b>${nums.dmg}</b></span><span>间隔 <b>${nums.cd}s</b></span>
              <span>${rangeLabel} <b>${Math.round(nums.range)}</b></span><span>数量 <b>×${nums.count}</b></span>
              <em>同名同阶可合成至 Ⅳ</em>
            </div>
          </div>
        </article>`;
      }).join('') + `</div>`;
    }

    codexItemsHtml() {
      const setCards = Object.values(B.ITEM_SETS).map(set => `
        <div class="codex-set" style="--sc:${set.color}">
          <div class="codex-set-head"><span class="seal-glyph" style="--seal:${set.color}">${set.glyph}</span><b>${set.name}</b><span>${set.tiers.map(t => t.count).join(' / ')} 件</span></div>
          <p>${set.desc}</p>
          ${set.tiers.map(t => `<div class="codex-set-tier"><i>${t.count}件</i><span>${t.short}</span></div>`).join('')}
        </div>`).join('');
      const tierOrder = { 0: 0, 1: 1, 2: 2, 3: 3 };
      const items = B.ITEMS.slice().sort((a, b) => (tierOrder[a.tier] - tierOrder[b.tier]) || a.set.localeCompare(b.set));
      const cards = items.map(item => {
        const ti = B.TIERS[item.tier], set = B.ITEM_SETS[item.set];
        return `<article class="codex-item${item.contract ? ' contract' : ''}" style="--sc:${set.color}" title="${item.name}：${B.itemTierDesc(item)}">
          ${itemArtSvg(item, 'small')}
          <div class="codex-item-main">
            <div class="codex-item-title"><b>${item.name}</b><em>${ti.name}</em><i>${set.name}</i>${item.contract ? '<u>契约</u>' : ''}</div>
            <p>${statDeltaHtml(item.stats)}</p>
          </div>
        </article>`;
      }).join('');
      return `<div class="codex-sets">${setCards}</div><div class="codex-items-grid">${cards}</div>`;
    }

    codexWorldsHtml() {
      return `<div class="codex-worlds-grid">` + B.MAP_IDS.map(id => {
        const m = B.BIOMES[id];
        const ev = B.MAP_EVENTS[id] || B.MAP_EVENTS.meadow;
        return `<article class="codex-world" style="--mc:${m.line}">
          <div class="codex-world-map">${mapPreviewSvg(id)}</div>
          <div class="codex-world-info">
            <h3>${m.name}<small>${m.tag}</small></h3>
            <p>${m.desc}</p>
            <p class="codex-world-event"><b>天象 · ${ev.name}</b>${ev.desc}</p>
            <div class="codex-world-tags"><span>${m.modsText}</span><span>掩体 · ${m.coverText}</span><span title="${ev.boss.desc}">首领 · ${ev.boss.name}</span></div>
          </div>
        </article>`;
      }).join('') + `</div>`;
    }

    /* ---------------- 本局构筑总览 ---------------- */
    openBuild() {
      if (!this.game.run) return;
      if (this.game.state === 'wave') this.game.pause();
      this.buildOpen = true;
      this.ui.buildModal.classList.remove('hidden');
      this.renderBuild();
      B.audio.sfx('click');
    }

    closeBuild() {
      this.buildOpen = false;
      this.ui.buildModal.classList.add('hidden');
      B.audio.sfx('click');
    }

    renderBuild() {
      const game = this.game, run = game.run;
      if (!run) return;
      const u = this.ui;
      const map = B.BIOMES[run.mapId] || B.BIOMES.meadow;
      const guard = run.mode === 'guard' && run.guard;
      const ev = B.MAP_EVENTS[run.mapId] || B.MAP_EVENTS.meadow;
      const setState = B.getSetState(run.items);
      const wish = run.wishSet && B.ITEM_SETS[run.wishSet];
      u.buildSub.textContent = guard
        ? `${run.character.name} 的第 ${run.wave} 波守卫行囊 · ${map.name}`
        : `${run.character.name} 的第 ${run.wave} 波行囊 · ${map.name}`;
      u.buildMeta.innerHTML = guard
        ? `<span><b>${run.character.name}</b></span><span>${run.difficulty.name}难度</span><span>三垣守卫</span><span>第 ${run.wave} / ${B.GUARD.totalWaves} 波</span><span>灵晶 ${run.guard.crystals}</span>` +
          (wish ? `<span class="wish">✦ 祈愿 · ${wish.name}</span>` : '')
        : `<span><b>${run.character.name}</b></span><span>${run.difficulty.name}难度</span><span>${map.name}</span>` +
          `<span>天象 · ${ev.name}</span><span>首领 · ${ev.boss.name}</span>` +
          (wish ? `<span class="wish">✦ 祈愿 · ${wish.name}</span>` : '');

      const typeNames = { ranged: '远程', melee: '近战', orbit: '环绕', aura: '光环' };
      const schoolCounts = B.weaponSchoolCounts(run.inventory);
      const weaponsHtml = run.inventory.map(w => {
        const def = B.WEAPON_BY_ID[w.id];
        if (!def) return '';
        const nums = B.weaponNumbers(def, w.tier), ti = B.TIERS[w.tier];
        const schoolDef = B.WEAPON_SCHOOLS[def.school]; const copies = (run.weaponCopies && run.weaponCopies[w.id]) || 1;
        return `<div class="build-weapon" style="--wc:${def.color}">
          <span class="build-weapon-icon">${iconOfWeapon(w.id)}</span>
          <div class="build-weapon-main">
            <div><b>${def.name}</b><em>${ti.name} ${ti.short}</em></div>
            <p>${typeNames[def.type] || '武器'} · ${def.tag} · 约 ${nums.dps} DPS · 间隔 ${nums.cd}s${schoolDef ? ` · ${schoolDef.glyph}${schoolDef.name}` : ''} · 同名×${copies}${copies >= 4 ? ' ★★' : (copies >= 2 ? ' ★' : '')}</p>
          </div>
        </div>`;
      }).join('');

      const setsHtml = setState.map(s => {
        const counts = {};
        for (const id of run.items) {
          const item = B.ITEM_BY_ID[id];
          if (item && item.set === s.id) counts[id] = (counts[id] || 0) + 1;
        }
        const chips = Object.keys(counts).map(id => {
          const item = B.ITEM_BY_ID[id];
          return `<span class="build-chip ${item.specialShort ? 'special' : ''}${item.contract ? ' contract' : ''}" title="${item.name}：${B.itemTierDesc(item)}">${itemArtSvg(item, 'tiny')}<b>${item.name}</b>${counts[id] > 1 ? ' ×' + counts[id] : ''}</span>`;
        }).join('');
        const stages = s.def.tiers.map(t => `<span class="${s.count >= t.count ? 'on' : ''}"><i>${t.count}件</i>${t.short}</span>`).join('');
        return `<div class="build-set ${run.wishSet === s.id ? 'wished' : ''}" style="--sc:${s.def.color}">
          <div class="build-set-head"><span class="seal-glyph small" style="--seal:${s.def.color}">${s.def.glyph}</span><b>${s.def.name}</b><em>${s.count} 件${run.wishSet === s.id ? ' · 祈愿' : ''}</em></div>
          <div class="build-set-detail">
            <div class="build-set-stages">${stages}</div>
            <div class="build-set-chips">${chips || '<span class="build-empty">尚未收集该套系奇物</span>'}</div>
          </div>
        </div>`;
      }).join('');

      const schoolHtml = Object.entries(B.WEAPON_SCHOOLS).map(([sid, sd]) => {
        const count = schoolCounts[sid] || 0, active = count >= 4 ? 4 : (count >= 2 ? 2 : 0);
        return `<div class="build-school ${active ? 'active' : ''}" style="--sc:${sd.color}" title="${sd.two}；${sd.four}">
          <span class="school-glyph">${sd.glyph}</span><div><b>${sd.name} <em>${count}/4</em></b><p>${active >= 4 ? '4件：' + sd.four : (active >= 2 ? '2件：' + sd.two + ' · 下一档 4件' : '2件：' + sd.two)}</p></div>
        </div>`;
      }).join('');
      const specialIds = [];
      for (const id of run.items) {
        const item = B.ITEM_BY_ID[id];
        if (item && item.specialShort && !specialIds.includes(id)) specialIds.push(id);
      }
      const specialsHtml = specialIds.map(id => {
        const item = B.ITEM_BY_ID[id], n = run.items.filter(x => x === id).length;
        return `<div class="build-special">${itemArtSvg(item, 'small')}<div><b>${item.name}${n > 1 ? ' ×' + n : ''}</b><p>${item.specialShort}</p></div></div>`;
      }).join('');

      u.buildBody.innerHTML = `
        <section class="build-section">
          <div class="build-section-head"><h3>武器</h3><span>同名同阶可合成 · 品质越高越强</span><b>${run.inventory.length} / 6</b></div>
          <div class="build-weapons">${weaponsHtml || '<div class="build-empty">行囊里还没有武器。</div>'}</div>
        </section>
        <section class="build-section">
          <div class="build-section-head"><h3>武器流派</h3><span>按不同基础武器计数 · 2 / 4 件激活羁绊</span><b>${Object.values(schoolCounts).filter(x => x >= 2).length} 个流派生效</b></div>
          <div class="build-schools">${schoolHtml}</div>
        </section>
        <section class="build-section">
          <div class="build-section-head"><h3>奇物共鸣</h3><span>同套系 3 / 6 件触发 · 祈愿后下一店必出该套系奇物</span><b>${run.items.length} 件奇物</b></div>
          <div class="build-sets">${setsHtml}</div>
        </section>
        <section class="build-section">
          <div class="build-section-head"><h3>特殊效果</h3><span>改变战局的传说奇物</span></div>
          <div class="build-specials">${specialsHtml || '<div class="build-empty">还没有特殊奇物。商店中带有「特殊奇物」标签的商品会在这里单独记录。</div>'}</div>
        </section>`;
      u.buildBody.scrollTop = 0;
    }

    /* ---------------- 守卫模式：整备界面 ---------------- */
    renderGuardPrep() {
      const game = this.game, run = game.run;
      if (!run || run.mode !== 'guard' || !run.guard) return;
      const u = this.ui, gg = run.guard, G = B.GUARD, plan = gg.wavePlan;
      const kindNames = {
        crawler: '紫芽虫', hopper: '赤翅蚜', shell: '铁壳菇', guard_ram: '凿垣甲虫',
        guard_leaper: '越垣蛾', guard_thief: '窃晶虫', boss_crown: '攻城首领', boss_final: '攻城首领'
      };
      u.guardWave.textContent = String(run.wave);
      u.guardCrystals.textContent = String(gg.crystals);
      u.guardSub.textContent = `${run.character.name} · ${run.difficulty.name}难度 · 守住灵种直到第 ${G.totalWaves} 波 · 灵种 ${Math.max(0, Math.ceil(gg.core.hp))} / ${gg.core.maxHp}`;
      u.guardStartLabel.textContent = `迎击第 ${run.wave} 波${plan && plan.boss ? ' · 首领来袭' : ''}`;
      u.guardLines.innerHTML = gg.lines.map((line, i) => {
        const def = G.lines[i];
        const nextCost = game.guardLineUpgradeCost(i);
        const maxLevel = G.lineMaxLevel;
        const maxed = line.level >= maxLevel;
        const repairCost = game.guardRepairCost(i);
        const pct = Math.max(0, Math.min(100, line.hp / line.maxHp * 100));
        const activeTraits = [3, 5].filter(l => line.level >= l).map(l => def.traits[l]);
        const passive = activeTraits.length ? `已激活：${activeTraits.join('；')}` : def.desc;
        const nextTrait = !maxed && def.traits[line.level + 1] ? def.traits[line.level + 1] : '';
        const nextText = maxed ? '已达最高等级' : (nextTrait || `下一级 Lv.${line.level + 1}`);
        const canUp = !maxed && gg.crystals >= nextCost;
        const canRepair = line.hp < line.maxHp && gg.crystals >= repairCost;
        return `<article class="guard-line-card" style="--lc:${line.color}">
          <div class="glc-head"><b>${line.name}</b><span class="glc-lv">Lv.${line.level} / ${maxLevel}</span></div>
          <p class="glc-passive ${activeTraits.length ? 'on' : ''}" title="${passive}">${passive}</p>
          <div class="glc-hp-row"><span>${Math.ceil(line.hp)} / ${line.maxHp}</span><div class="hpbar"><i style="width:${pct.toFixed(1)}%"></i></div></div>
          <div class="glc-actions">
            <button class="glc-btn upgrade" type="button" data-guard-line-action="upgrade" data-guard-line-index="${i}" ${canUp ? '' : 'disabled'}>${maxed ? '已满级' : `升级 Lv.${line.level + 1} · ${nextCost} ◆`}</button>
            <button class="glc-btn repair" type="button" data-guard-line-action="repair" data-guard-line-index="${i}" ${canRepair ? '' : 'disabled'}>${line.hp >= line.maxHp ? '完好' : `修复 · ${repairCost} ◆`}</button>
            <span class="glc-next" title="${nextText}">${nextText}</span>
          </div>
        </article>`;
      }).join('');

      if (plan) {
        const secondary = plan.gates.slice(1);
        const kindsHtml = Object.entries(plan.counts).filter(([k]) => k !== 'boss_crown' && k !== 'boss_final')
          .map(([k, n]) => `<span>${kindNames[k] || k} <b>×${n}</b></span>`).join('');
        const bossHtml = plan.boss ? `<div class="gth-boss">⚠ ${plan.boss.name} · ${plan.boss.desc}</div>` : '';
        u.guardThreat.innerHTML = `<div class="gth-main"><span class="gate-chip">${plan.gates[0]} 主攻</span><span>${plan.total} 只敌潮</span><em>${secondary.length ? '侧翼 ' + secondary.join(' / ') : '单路进攻'}</em></div>
          <div class="gth-kinds">${kindsHtml}</div>${bossHtml}`;
      }

      if (!G.towers[this.guardSelectedTower]) this.guardSelectedTower = 'arrow';
      u.guardTowerShop.innerHTML = Object.entries(G.towers).map(([id, def]) => `
        <button class="guard-tower-card ${this.guardSelectedTower === id ? 'selected' : ''}" type="button" data-guard-tower="${id}" style="--tc:${def.color}" title="${def.desc}">
          <span class="gtc-glyph">${def.glyph}</span>
          <span class="gtc-main"><span class="gtc-title"><b>${def.name}</b><span class="gtc-cost">${def.cost} ◆</span></span><span class="gtc-desc">${def.desc}</span></span>
        </button>`).join('');

      u.guardSlots.innerHTML = G.towerSlots.map((slot, i) => {
        const tw = gg.towers[i];
        const ringName = slot.ring === 'outer' ? '外环塔基' : '内环塔基';
        if (run.wave < slot.unlockWave) {
          return `<button class="guard-slot" type="button" disabled title="第 ${slot.unlockWave} 波前解锁"><div class="gs-top"><span class="gs-glyph">锁</span><b>塔基 ${i + 1}</b></div><span class="gs-sub">${ringName} · 第 ${slot.unlockWave} 波解锁</span></button>`;
        }
        if (tw.kind) {
          const def = G.towers[tw.kind], maxed = tw.level >= G.towerMaxLevel;
          const cost = maxed ? 0 : def.upgradeCosts[tw.level - 1];
          return `<button class="guard-slot built" type="button" data-guard-slot="${i}" style="--sc:${def.color}" title="${def.name} · ${def.desc}">
            <div class="gs-top"><span class="gs-glyph">${def.glyph}</span><b>${def.name}</b></div>
            <span class="gs-sub">Lv.${tw.level} · ${ringName}</span>
            <span class="gs-action">${maxed ? '已满级' : (gg.crystals >= cost ? `升级 · ${cost} ◆` : `升级需 ${cost} ◆`)}</span>
          </button>`;
        }
        const sel = G.towers[this.guardSelectedTower];
        return `<button class="guard-slot empty" type="button" data-guard-slot="${i}" style="--tc:${sel.color}" title="用 ${sel.name} 填满这座塔基">
          <div class="gs-top"><span class="gs-glyph">＋</span><b>塔基 ${i + 1}</b></div>
          <span class="gs-sub">${ringName} · 点击建造 ${sel.name}</span>
          <span class="gs-action">${gg.crystals >= sel.cost ? `${sel.cost} ◆` : `需要 ${sel.cost} ◆`}</span>
        </button>`;
      }).join('');
      u.guardHint.innerHTML = `战斗中点 <b>B</b> 可打开构筑总览；清场时未拾取的灵晶按 60% 回收；未破防线复愈 10%，已破防线以 25% 重立。<br>补给站消耗灵砂购买装备与奇物；灵晶只用于防线与防护塔。`;
    }

    /* ---------------- 游戏状态同步 ---------------- */
    onState(state, game) {
      const u = this.ui;
      if (this.buildOpen && state !== 'paused' && state !== 'shop' && state !== 'guardprep') {
        this.buildOpen = false;
        u.buildModal.classList.add('hidden');
      }
      u.screenHome.classList.remove('active');
      u.screenSetup.classList.remove('active');
      u.screenShop.classList.remove('active');
      u.screenGuard.classList.remove('active');
      u.screenLevelup.classList.remove('active');
      u.screenPause.classList.remove('active');
      u.screenEnd.classList.remove('active');
      u.hud.classList.toggle('hidden', state === 'home' || state === 'end');
      this.setupOpen = false;
      switch (state) {
        case 'home':
          this.closeGuide();
          u.screenHome.classList.add('active');
          this.refreshHome();
          break;
        case 'wave':
          if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
          if (this.guideOpen) this.closeGuide();
          break;
        case 'waveend':
          break;
        case 'shop':
          u.screenShop.classList.add('active');
          this.renderShop();
          break;
        case 'guardprep':
          u.screenGuard.classList.add('active');
          this.renderGuardPrep();
          break;
        case 'levelup':
          u.screenLevelup.classList.add('active');
          this.renderLevelUp();
          break;
        case 'paused':
          u.screenPause.classList.add('active');
          this.updateSoundUI();
          this.updateQualityUI();
          break;
        case 'end':
          u.screenEnd.classList.add('active');
          this.renderEnd();
          break;
        default:
          break;
      }
      if (state === 'levelup' || state === 'paused') {
        B.audio.setDuck(0.58);
      } else if (state === 'end') {
        B.audio.setDuck(0);
      } else {
        B.audio.setDuck(1);
        let scene = 'home';
        if (state === 'shop' || state === 'guardprep') scene = 'shop_rest';
        else if (state === 'wave' || state === 'waveend') {
          const run = game && game.run;
          if (run) {
            if (run.mode === 'guard') scene = run.wave >= 9 ? 'guard_siege' : 'guard_watch';
            else if (run.wave === 10) scene = 'boss_crown';
            else if (run.wave === 20) scene = 'boss_wither';
            else scene = run.wave <= 9 ? 'field_dawn' : 'field_night';
          }
        }
        B.audio.setScene(scene);
      }
      if (this.view3d) this.view3d.onState(state, game);
      this.updateViewUI();
    }

    /* ---------------- 输入事件 ---------------- */
    bindEvents() {
      const u = this.ui;
      u.btnStart.addEventListener('click', () => this.openSetup('home'));
      u.btnGuard.addEventListener('click', () => this.openSetup('home', 'guard'));
      const be = document.getElementById('btn-endless'); if (be) be.addEventListener('click', () => this.openSetup('home', 'endless'));
      const bc = document.getElementById('btn-coop'); if (bc) bc.addEventListener('click', () => this.openSetup('home', 'coop'));
      const p2opts = document.getElementById('coop-p2-options');
      if (p2opts) p2opts.addEventListener('click', ev => { const b = ev.target.closest('[data-p2-char]'); if (!b) return; this.selectedChar2 = b.dataset.p2Char; this.syncSelections(); B.audio.sfx('click'); });
      u.btnGuide.addEventListener('click', () => this.openGuide());
      const skillBtn = document.getElementById('btn-hud-skill');
      if (skillBtn) skillBtn.addEventListener('click', () => this.game.castCharacterSkill());
      const homeHero = document.getElementById('home-hero-card');
      if (homeHero) homeHero.addEventListener('click', ev => { if (ev.target.closest('[data-vact="char"]')) this.openSetup('home'); });
      $('btn-home-settings').addEventListener('click', () => this.openSettings());
      $('btn-pause-settings').addEventListener('click', () => this.openSettings());
      $('btn-settings-close').addEventListener('click', () => this.closeSettings());
      $('btn-settings-done').addEventListener('click', () => this.closeSettings());
      $('btn-settings-reset').addEventListener('click', () => { if (this.view3d) { this.view3d.resetSettings(); this.syncSettingsUI(); this.showToast('3D 与操控设置已恢复默认。', 'info'); } });
      $('settings-modal').addEventListener('click', ev => { if (ev.target === $('settings-modal')) this.closeSettings(); });
      for (const id of ['set-fov', 'set-sensitivity', 'set-shake', 'set-quality', 'set-crosshair', 'set-crosshair-color', 'set-invert', 'set-bob', 'set-look-mode', 'set-smoothing', 'set-line-length', 'set-show-look-line']) {
        $(id).addEventListener('input', () => this.applySettingsUI()); $(id).addEventListener('change', () => this.applySettingsUI());
      }
      u.btnCodex.addEventListener('click', () => this.openCodex('weapons'));
      u.btnSetupGuide.addEventListener('click', () => this.openGuide());
      u.btnSetupCodex.addEventListener('click', () => this.openCodex('weapons'));
      u.btnPauseGuide.addEventListener('click', () => this.openGuide());
      u.btnHomeSound.addEventListener('click', () => this.toggleSound());
      u.btnPauseSound.addEventListener('click', () => this.toggleSound());
      u.btnPauseQuality.addEventListener('click', () => {
        const key = this.game.cycleQuality();
        this.updateQualityUI();
        B.audio.sfx('click');
        const def = B.GRAPHICS[key];
        if (def) this.showToast(`画质切换为「${def.label}」· ${def.desc}`, 'info');
      });
      u.btnPauseView.addEventListener('click', () => this.toggleView3D());
      u.btnHudSound.addEventListener('click', () => this.toggleSound());
      u.btnSetupBack.addEventListener('click', () => this.backFromSetup());
      u.btnEmbark.addEventListener('click', () => this.embark());
      u.btnPause.addEventListener('click', () => this.game.pause());
      u.btnHudBuild.addEventListener('click', () => this.openBuild());
      u.btnPauseBuild.addEventListener('click', () => this.openBuild());
      u.btnShopBuild.addEventListener('click', () => this.openBuild());
      u.btnGuardBuild.addEventListener('click', () => this.openBuild());
      u.btnGuardShop.addEventListener('click', () => { B.audio.sfx('click'); this.game.openGuardShop(); });
      u.btnGuardStart.addEventListener('click', () => { B.audio.sfx('click'); this.game.startGuardWave(); });
      u.guardTowerShop.addEventListener('click', (ev) => {
        const card = ev.target.closest('[data-guard-tower]');
        if (!card) return;
        this.guardSelectedTower = card.dataset.guardTower;
        B.audio.sfx('click');
        this.renderGuardPrep();
      });
      u.guardSlots.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-guard-slot]');
        if (!btn || btn.disabled) return;
        const index = Number(btn.dataset.guardSlot);
        const tw = this.game.run && this.game.run.guard && this.game.run.guard.towers[index];
        if (!tw) return;
        if (tw.kind) this.game.upgradeGuardTower(index);
        else this.game.buildGuardTower(index, this.guardSelectedTower);
      });
      u.guardLines.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-guard-line-action]');
        if (!btn || btn.disabled) return;
        const index = Number(btn.dataset.guardLineIndex);
        if (btn.dataset.guardLineAction === 'upgrade') this.game.upgradeGuardLine(index);
        else this.game.repairGuardLine(index);
      });
      u.btnResume.addEventListener('click', () => { B.audio.sfx('click'); this.game.resume(); if (this.view3d && this.view3d.active) this.view3d.lockPointer(); });
      u.btnAbandon.addEventListener('click', () => { B.audio.sfx('click'); this.game.abandonRun(); });

      u.characterGrid.addEventListener('click', (ev) => {
        const card = ev.target.closest('.char-card');
        if (!card) return;
        this.selectedChar = card.dataset.char;
        this.syncSelections();
        B.audio.sfx('click');
      });
      u.difficultyOptions.addEventListener('click', (ev) => {
        const btn = ev.target.closest('.diff-btn');
        if (!btn) return;
        this.selectedDiff = btn.dataset.diff;
        this.syncSelections();
        B.audio.sfx('click');
      });
      u.mapOptions.addEventListener('click', (ev) => {
        const btn = ev.target.closest('.map-btn');
        if (!btn) return;
        this.selectedMap = btn.dataset.map;
        this.syncSelections();
        B.audio.sfx('click');
      });

      u.shopCards.addEventListener('click', (ev) => {
        const lock = ev.target.closest('[data-lock-index]');
        if (lock) { this.game.toggleLock(Number(lock.dataset.lockIndex)); return; }
        const card = ev.target.closest('.shop-card');
        if (!card) return;
        const buy = ev.target.closest('[data-buy-index]') || card.querySelector('[data-buy-index]');
        if (buy && !buy.disabled) { this.game.buyOffer(Number(buy.dataset.buyIndex), this.game.run.shopOwner === 2 ? 2 : 1); }
      });
      u.btnReroll.addEventListener('click', () => { this.game.rerollShop(this.game.run.shopOwner === 2 ? 2 : 1); });
      const levelReroll = document.getElementById('btn-levelup-reroll');
      if (levelReroll) levelReroll.addEventListener('click', () => { if (this.game.rerollLevelUp()) B.audio.sfx('levelup'); });
      u.btnHeal.addEventListener('click', () => { this.game.buyHeal(this.game.run.shopOwner === 2 ? 2 : 1); });
      const shopTabs = document.getElementById('shop-owner-tabs');
      if (shopTabs) shopTabs.addEventListener('click', ev => { const b = ev.target.closest('[data-shop-owner]'); if (!b) return; this.game.run.shopOwner = Number(b.dataset.shopOwner) === 2 ? 2 : 1; B.audio.sfx('click'); this.renderShop(); });
      u.btnNextWave.addEventListener('click', () => { B.audio.sfx('click'); this.game.startNextWave(); });
      u.shopResonance.addEventListener('click', (ev) => {
        const row = ev.target.closest('[data-set-id]');
        if (row) this.toggleWish(row.dataset.setId);
      });
      u.shopResonance.addEventListener('keydown', (ev) => {
        if (ev.code !== 'Enter' && ev.code !== 'Space') return;
        const row = ev.target.closest('[data-set-id]');
        if (!row) return;
        ev.preventDefault();
        this.toggleWish(row.dataset.setId);
      });

      u.levelupCards.addEventListener('click', (ev) => {
        const card = ev.target.closest('[data-upgrade-index]');
        if (!card) return;
        this.game.chooseUpgrade(Number(card.dataset.upgradeIndex));
      });

      u.btnAgain.addEventListener('click', () => {
        const run = this.game.run;
        if (!run) return;
        B.audio.resume(); B.audio.sfx('click');
        this.game.startRun(run.character.id, run.difficulty.id, run.mapId, run.mode, run.ally && run.ally.character ? run.ally.character.id : this.selectedChar2);
      });
      u.btnRetry.addEventListener('click', () => {
        B.audio.sfx('click');
        if (!this.game.retryWave()) this.showToast('当前没有可重试的波次。', 'warn');
      });
      u.btnChange.addEventListener('click', () => {
        const run = this.game.run;
        if (run) {
          this.selectedChar = run.character.id; this.selectedDiff = run.difficulty.id;
          if (run.ally && run.ally.character) this.selectedChar2 = run.ally.character.id;
          if (run.mode !== 'guard') this.selectedMap = run.mapId;
        }
        const endMode = run && ['guard', 'endless', 'coop'].includes(run.mode) ? run.mode : 'adventure';
        this.openSetup('end', endMode);
      });
      u.btnHome.addEventListener('click', () => { B.audio.sfx('click'); this.game.abandonRun(); });

      u.guideModal.addEventListener('click', (ev) => {
        if (ev.target === u.guideModal || ev.target.closest('[data-close-guide]')) this.closeGuide();
      });
      u.codexModal.addEventListener('click', (ev) => {
        if (ev.target === u.codexModal || ev.target.closest('[data-close-codex]')) { this.closeCodex(); return; }
        const tab = ev.target.closest('.codex-tab');
        if (tab) { this.setCodexTab(tab.dataset.codexTab); B.audio.sfx('click'); }
      });
      u.buildModal.addEventListener('click', (ev) => {
        if (ev.target === u.buildModal || ev.target.closest('[data-close-build]')) this.closeBuild();
      });

      window.addEventListener('keydown', (ev) => {
        if (this.settingsOpen) {
          if (ev.code === 'Escape') { ev.preventDefault(); this.closeSettings(); }
          return;
        }
        if (this.guideOpen) {
          if (ev.code === 'Escape') { ev.preventDefault(); this.closeGuide(); }
          return;
        }
        if (this.codexOpen) {
          if (ev.code === 'Escape') { ev.preventDefault(); this.closeCodex(); }
          return;
        }
        if (this.buildOpen) {
          if (ev.code === 'Escape') { ev.preventDefault(); this.closeBuild(); }
          return;
        }
        if (this.setupOpen) {
          if (ev.code === 'Escape') { ev.preventDefault(); this.backFromSetup(); }
          return;
        }
        const st = this.game.state;
        if (st === 'wave' || st === 'paused') {
          if (ev.code === 'KeyF' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
            ev.preventDefault(); this.game.castCharacterSkill(); return;
          }
          if (ev.code === 'KeyV' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
            ev.preventDefault(); this.toggleView3D(); return;
          }
        }
        if ((st === 'wave' || st === 'guardprep') && ev.code === 'KeyB' && !ev.repeat) {
          ev.preventDefault(); this.openBuild(); return;
        }
        if (st === 'home') {
          if (ev.code === 'Enter' && !ev.repeat) {
            const ae = document.activeElement;
            if (!ae || ae === document.body || ae === u.canvas) {
              ev.preventDefault();
              this.openSetup('home');
            }
          }
          return;
        }
        if (st === 'wave' && (ev.code === 'Escape' || ev.code === 'KeyP')) {
          ev.preventDefault();
          this.game.pause();
        } else if (st === 'paused' && (ev.code === 'Escape' || ev.code === 'KeyP')) {
          ev.preventDefault();
          this.game.resume();
        } else if (st === 'levelup' && ['Digit1', 'Digit2', 'Digit3'].includes(ev.code)) {
          ev.preventDefault();
          this.game.chooseUpgrade(Number(ev.code.slice(-1)) - 1);
        } else if (st === 'shop' && ev.code === 'Enter') {
          const ae = document.activeElement;
          if (!ae || ae === document.body) { ev.preventDefault(); this.game.startNextWave(); }
        }
      });
    }

    /* ---------------- HUD ---------------- */
    renderMechanicHud(run) {
      const el = this.ui.hudMechanics;
      if (!el) return;
      const owned = B.MECHANICS.filter(m => (run.mechanics || {})[m.id]);
      if (!owned.length) {
        if (this._mechHudKey !== '') { el.innerHTML = ''; this._mechHudKey = ''; el.classList.add('hidden'); }
        return;
      }
      el.classList.remove('hidden');
      const cds = run.mechanicCd || {}, counts = run.mechanicCounters || {};
      const key = owned.map(m => {
        const rank = run.mechanics[m.id];
        let tray = '';
        if (Math.ceil((cds[m.id] || 0) * 10) > 0) tray = Math.ceil((cds[m.id] || 0) * 10) / 10;
        else if (m.id === 'echo') tray = `${Math.min(rank >= 2 ? 2 : 3, counts.echo || 0)}/${rank >= 2 ? 2 : 3}`;
        else if (m.id === 'cloudpiercer') tray = `${Math.min(rank >= 2 ? 4 : 5, counts.cloudpiercer || 0)}/${rank >= 2 ? 4 : 5}`;
        else if (m.id === 'firefly') tray = `${Math.min(rank >= 2 ? 9 : 12, counts.firefly || 0)}/${rank >= 2 ? 9 : 12}`;
        else if (m.id === 'overbloom' && run.shield > 0) tray = `盾${Math.ceil(run.shield)}`;
        return `${m.id}${rank}:${tray}`;
      }).join('|');
      if (key === this._mechHudKey) return;
      this._mechHudKey = key;
      el.innerHTML = owned.map(m => {
        const rank = run.mechanics[m.id];
        let tray = '';
        if (Math.ceil((cds[m.id] || 0) * 10) > 0) tray = `${Math.ceil((cds[m.id] || 0) * 10) / 10}s`;
        else if (m.id === 'echo') tray = `${Math.min(rank >= 2 ? 2 : 3, counts.echo || 0)}/${rank >= 2 ? 2 : 3}`;
        else if (m.id === 'cloudpiercer') tray = `${Math.min(rank >= 2 ? 4 : 5, counts.cloudpiercer || 0)}/${rank >= 2 ? 4 : 5}`;
        else if (m.id === 'firefly') tray = `${Math.min(rank >= 2 ? 9 : 12, counts.firefly || 0)}/${rank >= 2 ? 9 : 12}`;
        else if (m.id === 'overbloom' && run.shield > 0) tray = `盾${Math.ceil(run.shield)}`;
        return `<span class="hud-mech-chip" style="--mech:${m.color}" title="${m.name} · ${m.tag} · ${rank === 1 ? 'Ⅰ' : 'Ⅱ'} 阶"><i>${m.glyph}</i><b>${m.name}</b><em>${rank === 1 ? 'Ⅰ' : 'Ⅱ'}</em>${tray ? `<small>${tray}</small>` : ''}</span>`;
      }).join('');
    }

    updateSkillHud(game) {
      const btn = document.getElementById('btn-hud-skill');
      if (!btn) return;
      const run = game && game.run, sk = run && run.character && run.character.skill;
      if (!sk || (game.state !== 'wave' && game.state !== 'paused')) { btn.classList.add('hidden'); return; }
      const cd = Math.max(0, run.activeSkillCd || 0);
      btn.classList.remove('hidden'); btn.classList.toggle('ready', cd <= 0);
      btn.innerHTML = `<b>${sk.name}</b><small>${cd > 0 ? cd.toFixed(1) + 's' : 'F · 就绪'}</small>`;
      btn.title = `${sk.name}：${sk.desc}（冷却 ${sk.cd} 秒）`;
    }

    updateHud(game) {
      const run = game.run;
      if (!run || game.state === 'home' || game.state === 'end') return;
      const p2box = document.getElementById('hud-p2');
      if (p2box) {
        const a = run.ally, show = run.mode === 'coop' && a;
        p2box.classList.toggle('hidden', !show);
        if (show) {
          p2box.classList.toggle('downed', !!a.downed);
          const nm = document.getElementById('hud-p2-name'), lv = document.getElementById('hud-p2-level'), st = document.getElementById('hud-p2-state');
          const hpFill = document.getElementById('hud-p2-hp-fill'), hpTxt = document.getElementById('hud-p2-hp-text'), xpFill = document.getElementById('hud-p2-xp-fill'), xpTxt = document.getElementById('hud-p2-xp-text');
          if (nm) nm.textContent = `P2 · ${a.character ? a.character.name : '芽灵'}`;
          if (lv) lv.textContent = `Lv.${a.level || 1}`;
          if (st) st.textContent = a.downed ? `倒地 ${Math.max(0, 15 - (a.downTimer || 0)).toFixed(1)}s · 靠近唤醒` : (a.activeSkillCd > 0 ? `Enter技能 ${a.activeSkillCd.toFixed(1)}s` : 'Enter技能 · 就绪');
          if (hpFill) hpFill.style.width = Math.max(0, Math.min(100, (a.hp || 0) / Math.max(1, a.maxHp || 1) * 100)).toFixed(1) + '%';
          if (hpTxt) hpTxt.textContent = `${B.fmtHp(a.hp || 0)} / ${B.fmtHp(a.maxHp || 1)}`;
          if (xpFill) xpFill.style.width = Math.max(0, Math.min(100, (a.xp || 0) / Math.max(1, a.xpNext || 1) * 100)).toFixed(1) + '%';
          if (xpTxt) xpTxt.textContent = `灵光 ${Math.floor(a.xp || 0)} / ${a.xpNext || '?'}`;
        }
      }
      const c = this._hud;
      if (!c.hpPct) c.hpPct = -1;
      const hpPct = Math.max(0, Math.min(100, run.hp / run.maxHp * 100));
      if (Math.abs(c.hpPct - hpPct) > 0.35) {
        c.hpPct = hpPct;
        this.ui.hudHpFill.style.width = hpPct.toFixed(1) + '%';
      }
      const xpPct = Math.max(0, Math.min(100, run.xp / run.xpNext * 100));
      if (Math.abs((c.xpPct ?? -1) - xpPct) > 0.8) {
        c.xpPct = xpPct;
        this.ui.hudXpFill.style.width = xpPct.toFixed(1) + '%';
      }
      const hpText = `${B.fmtHp(run.hp)} / ${B.fmtHp(run.maxHp)}`;
      if (c.hpText !== hpText) { c.hpText = hpText; this.ui.hudHpText.textContent = hpText; }
      if (this.ui.hudShield) {
        if (run.shield > 0.05) {
          const shieldText = `护膜 ${B.fmtHp(run.shield)}`;
          if (c.shieldText !== shieldText) { c.shieldText = shieldText; this.ui.hudShield.textContent = shieldText; }
          this.ui.hudShield.classList.remove('hidden');
        } else {
          c.shieldText = ''; this.ui.hudShield.classList.add('hidden');
        }
      }
      this.renderMechanicHud(run);
      this.updateSkillHud(game);
      let musicIntensity = 0;
      if (run.mode === 'guard' && run.guard) {
        const coreFrac = run.guard.core.hp / Math.max(1, run.guard.core.maxHp);
        musicIntensity = coreFrac < 0.35 ? 2 : (coreFrac < 0.65 ? 1 : 0);
      } else if (game.boss && !game.boss.dead) {
        musicIntensity = game.boss.enraged ? 2 : (game.boss.hp / Math.max(1, game.boss.maxHp) < 0.5 ? 1 : 0);
      } else if (run.mode !== 'guard') {
        const frac = run.waveTime / Math.max(0.1, run.waveDuration);
        musicIntensity = frac >= 0.8 ? 2 : (frac >= 0.55 ? 1 : 0);
      }
      B.audio.setIntensity(musicIntensity);
      const xpText = `灵光 ${Math.floor(run.xp)} / ${run.xpNext}`;
      if (c.xpText !== xpText) { c.xpText = xpText; this.ui.hudXpText.textContent = xpText; }
      if (this._lastAvatarId !== run.character.id) {
        this._lastAvatarId = run.character.id;
        this.ui.hudAvatar.innerHTML = avatarSvg(run.character);
        this.ui.hudName.textContent = run.character.name;
      }
      const lvl = `Lv.${run.level}${run.pendingLevels > 0 ? ` · 待选灵光×${run.pendingLevels}` : ''}`;
      if (c.lvl !== lvl) { c.lvl = lvl; this.ui.hudLevel.textContent = lvl; }
      const kills = `击败 ${run.waveKills}`;
      if (c.kills !== kills) { c.kills = kills; this.ui.hudWaveKills.textContent = kills; }
      const gold = String(run.gold);
      if (c.gold !== gold) { c.gold = gold; this.ui.hudGold.textContent = gold; }
      const wave = `第 ${run.wave} 波`;
      if (c.wave !== wave) { c.wave = wave; this.ui.hudWave.textContent = wave; }
      const guard = run.mode === 'guard';
      const waveTotal = run.mode === 'endless' ? '∞' : String(guard ? B.GUARD.totalWaves : B.TOTAL_WAVES);
      if (c.waveTotal !== waveTotal) { c.waveTotal = waveTotal; this.ui.hudWaveTotal.textContent = waveTotal; }
      if (guard && run.guard) {
        this.ui.hudCrystals.classList.remove('hidden');
        this.ui.hudGuard.classList.remove('hidden');
        const crystals = String(run.guard.crystals);
        if (c.crystals !== crystals) { c.crystals = crystals; this.ui.hudCrystalCount.textContent = crystals; }
        const guardSig = run.guard.core.hp + '|' + run.guard.core.maxHp + '|' + run.guard.lines.map(l => Math.ceil(l.hp) + '|' + l.maxHp + '|' + l.level).join(',');
        if (c.guardSig !== guardSig) {
          c.guardSig = guardSig;
          const corePct = Math.max(0, Math.min(100, run.guard.core.hp / Math.max(1, run.guard.core.maxHp) * 100));
          this.ui.hudCoreFill.style.width = corePct.toFixed(1) + '%';
          this.ui.hudCoreText.textContent = `${Math.max(0, Math.ceil(run.guard.core.hp))} / ${run.guard.core.maxHp}`;
          this.ui.hudGuardLines.innerHTML = run.guard.lines.map(line => {
            const pct = Math.max(0, Math.min(100, line.hp / Math.max(1, line.maxHp) * 100));
            return `<div class="hg-line ${line.hp <= 0 ? 'broken' : ''}" style="--lc:${line.color}"><span class="hgl-name">${line.short}<i>Lv${line.level}</i></span><div class="hg-bar"><i style="width:${pct.toFixed(1)}%"></i></div><b>${Math.ceil(Math.max(0, line.hp))}</b></div>`;
          }).join('');
        }
      } else {
        this.ui.hudCrystals.classList.add('hidden');
        this.ui.hudGuard.classList.add('hidden');
      }
      const biome = B.BIOMES[game.biome] ? B.BIOMES[game.biome].name : '';
      if (c.biome !== biome) { c.biome = biome; this.ui.hudBiome.textContent = biome; }
      let hazardText = '';
      if (!guard && (game.state === 'wave' || game.state === 'paused')) {
        const mapEvent = B.MAP_EVENTS[game.biome] || B.MAP_EVENTS.meadow;
        if (run.eventBuffTime > 0) hazardText = `天象 · ${mapEvent.name} ${Math.ceil(run.eventBuffTime)}s`;
        else if ((game.hazards || []).length) hazardText = (game.hazards || []).some(h => h.t >= h.warn) ? `天象 · ${mapEvent.name} 注意脚下` : `天象 · ${mapEvent.name} 预警`;
        else if (run.hazardCd > 0) hazardText = `天象 · ${mapEvent.name} ${Math.ceil(run.hazardCd)}s`;
        if (run.fieldEvent && !run.fieldEvent.done) {
          const fe = (B.FIELD_EVENT_BY_ID || {})[run.fieldEvent.id];
          if (fe) {
            const eventText = `野外事件 · ${fe.name} ${Math.max(0, Math.ceil(run.fieldEvent.at - run.waveTime))}s`;
            hazardText = hazardText ? `${hazardText} ｜ ${eventText}` : eventText;
          }
        }
      }
      if (c.hazard !== hazardText) {
        c.hazard = hazardText;
        this.ui.hudHazard.textContent = hazardText;
        this.ui.hudHazard.classList.toggle('hidden', !hazardText);
      }
      let timer, prog;
      if (guard) {
        if (game.state === 'guardprep' || !run.guard || !run.guard.active) {
          timer = '整备'; prog = 0;
        } else {
          const gg = run.guard;
          const remainingEnemies = Math.max(0, gg.waveTotal - gg.spawned + game.enemies.filter(e => !e.dead).length);
          timer = `敌潮 ${remainingEnemies}`;
          prog = gg.waveTotal > 0 ? Math.max(0, Math.min(1, (gg.waveTotal - remainingEnemies) / gg.waveTotal)) : 0;
        }
      } else {
        const remaining = Math.max(0, run.waveDuration - run.waveTime);
        const secs = Math.max(0, Math.ceil(remaining));
        timer = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
        prog = Math.max(0, Math.min(1, run.waveTime / run.waveDuration));
      }
      if (c.timer !== timer) { c.timer = timer; this.ui.hudTimer.textContent = timer; }
      if (c.timerGuard !== guard) {
        c.timerGuard = guard;
        this.ui.hudTimer.classList.toggle('guard-count', guard);
      }
      if (c.overtime !== run.overtime) {
        c.overtime = run.overtime;
        this.ui.hudTimer.classList.toggle('overtime', !!run.overtime);
      }
      if (Math.abs((c.prog ?? -1) - prog) > 0.002) {
        c.prog = prog;
        this.ui.hudWaveFill.style.width = (prog * 100).toFixed(1) + '%';
      }
      // 武器栏与奇物
      const invSig = run.inventory.map(w => w.id + w.tier).join(',') + '|' + run.items.join(',');
      if (invSig !== this._lastHudInv) {
        this._lastHudInv = invSig;
        let h = '';
        for (let i = 0; i < 6; i++) {
          const w = run.inventory[i];
          if (w) {
            const def = B.WEAPON_BY_ID[w.id], ti = B.TIERS[w.tier];
            h += `<div class="hud-slot filled" style="--tier:${ti.color}" title="${def.name} · ${ti.name} ${ti.short}">${iconOfWeapon(w.id)}<span class="hud-slot-tier">${ti.short}</span></div>`;
          } else h += `<div class="hud-slot empty"></div>`;
        }
        this.ui.hudInventory.innerHTML = h;
        if (run.items.length === 0) {
          this.ui.hudItems.innerHTML = '<span class="hud-items-empty">奇物袋还是空的</span>';
        } else {
          const counts = {};
          for (const id of run.items) counts[id] = (counts[id] || 0) + 1;
          const ids = Object.keys(counts).slice(-5);
          let itemHtml = ids.map(id => {
            const item = B.ITEM_BY_ID[id];
            return `<span class="hud-item-chip${item.contract ? ' contract' : ''}" title="${item.name}：${B.itemTierDesc(item)}">${itemArtSvg(item, 'tiny')}${counts[id] > 1 ? '×' + counts[id] : item.name}</span>`;
          }).join('') + (Object.keys(counts).length > 5 ? `<span class="hud-items-more">+${Object.keys(counts).length - 5}种</span>` : '');
          const setState = B.getSetState(run.items);
          for (const s of setState) {
            if (s.count < 2) continue;
            const tip = s.def.tiers.map(t => `${t.count}件：${t.short}`).join('；');
            itemHtml += `<span class="hud-resonance ${s.active.length ? 'active' : ''}" style="--sc:${s.def.color}" title="${s.def.name}共鸣 · ${s.count}件：${tip}"><i>${s.def.glyph}</i>${s.def.name} ${s.count}/${s.next ? s.next.count : 6}</span>`;
          }
          this.ui.hudItems.innerHTML = itemHtml;
        }
      }
      // 首领血条
      const boss = game.boss;
      const showBoss = !!(boss && !boss.dead && game.state === 'wave');
      if (c.showBoss !== showBoss) { c.showBoss = showBoss; this.ui.bossBar.classList.toggle('hidden', !showBoss); }
      if (showBoss) {
        const bn = boss.name;
        if (c.bossName !== bn) { c.bossName = bn; this.ui.bossName.textContent = bn; }
        const bp = Math.max(0, Math.min(100, boss.hp / boss.maxHp * 100));
        if (Math.abs((c.bossPct ?? -1) - bp) > 0.2) { c.bossPct = bp; this.ui.bossFill.style.width = bp.toFixed(1) + '%'; }
        const bht = `${Math.ceil(boss.hp)} / ${Math.ceil(boss.maxHp)}`;
        if (c.bossHp !== bht) { c.bossHp = bht; this.ui.bossHpText.textContent = bht; }
        const enraged = !!boss.enraged;
        if (c.bossEnraged !== enraged) { c.bossEnraged = enraged; this.ui.bossBar.classList.toggle('enraged', enraged); }
      }
      // 灵闪
      const ready = run.dashCd <= 0;
      if (c.dashReady !== ready) { c.dashReady = ready; this.ui.dashPill.classList.toggle('ready', ready); }
      const dashTxt = ready ? '就绪' : `${run.dashCd.toFixed(1)}s`;
      if (c.dashTxt !== dashTxt) { c.dashTxt = dashTxt; this.ui.dashText.textContent = dashTxt; }
      const dashScale = ready ? 1 : Math.max(0, Math.min(1, 1 - run.dashCd / 2.8));
      if (Math.abs((c.dashScale ?? -1) - dashScale) > 0.02) { c.dashScale = dashScale; this.ui.dashBar.style.transform = `scaleX(${dashScale})`; }
    }

    /* ---------------- 商店 ---------------- */
    renderShop() {
      const game = this.game, run = game.run;
      if (!run || !game.shop) return;
      const owner = run.mode === 'coop' && run.shopOwner === 2 ? 2 : 1;
      const tabs = document.getElementById('shop-owner-tabs');
      if (tabs) {
        const show = run.mode === 'coop' && run.ally;
        tabs.classList.toggle('hidden', !show);
        if (show) tabs.innerHTML =
          `<button type="button" class="shop-owner-tab ${owner === 1 ? 'active' : ''}" data-shop-owner="1"><span>P1 · ${run.character.name}</span><b>✦ ${run.gold}</b></button>` +
          `<button type="button" class="shop-owner-tab ${owner === 2 ? 'active' : ''}" data-shop-owner="2"><span>P2 · ${run.ally.character.name}</span><b>✦ ${run.ally.gold}</b></button>`;
      }
      if (owner === 2) return game.withActor(2, () => this._renderShop());
      return this._renderShop();
    }

    _renderShop() {
      const game = this.game, run = game.run, shop = game.shop;
      if (!run || !shop) return;
      const u = this.ui;
      u.shopCleared.textContent = String(shop.clearedWave);
      u.shopNext.textContent = String(shop.nextWave);
      u.shopGold.textContent = String(run.gold);
      u.shopLevel.textContent = `${run.character.name} · Lv.${run.level}`;
      const s = run.lastSummary;
      const tw = this.game.shopTierWeights(shop.clearedWave, run.stats.luck || 0);
      const tierText = tw.map((p, i) => p > 0 ? `${B.TIERS[i].name} ${Math.round(p * 100)}%` : null).filter(Boolean).join(' / ');
      u.shopSummary.innerHTML = (s
        ? `<span><i>击败</i><b>${s.kills}</b></span><span><i>收集</i><b>${s.gold} 灵砂</b></span><span><i>用时</i><b>${Math.round(s.time)} 秒</b></span>`
        : '<span><i>准备</i><b>整装待发</b></span>') + `<span><i>本间物价</i><b>×${B.shopInflation(shop.nextWave).toFixed(2)}</b></span><span title="品质越高，基础数值越强；稀有从第3波、传说从第8波起出现，幸运提高高品质出现率"><i>货架分层</i><b>${tierText}</b></span>`;
      u.shopCards.innerHTML = shop.offers.map((o, i) => this.offerCardHtml(o, i, run)).join('');
      const wcap = (run.character.special && run.character.special.maxWeapons) || 6;
      u.shopInvCount.textContent = `${run.inventory.length} / ${wcap}`;
      let slots = '';
      for (let i = 0; i < wcap; i++) {
        const w = run.inventory[i];
        if (w) {
          const def = B.WEAPON_BY_ID[w.id], ti = B.TIERS[w.tier];
          slots += `<div class="equip-slot filled" style="--tier:${ti.color};--tierglow:${ti.glow}" title="${def.name} · ${ti.name} ${ti.short}：${def.desc}">
            <span class="equip-slot-tier">${ti.short}</span>${iconOfWeapon(w.id)}</div>`;
        } else {
          slots += '<div class="equip-slot empty"><span>空</span></div>';
        }
      }
      u.shopInventory.innerHTML = slots;
      // 奇物袋
      const counts = {};
      for (const id of run.items) counts[id] = (counts[id] || 0) + 1;
      const ownedIds = Object.keys(counts);
      u.shopItemsCount.textContent = `${run.items.length} 件`;
      u.shopItems.innerHTML = ownedIds.length
        ? ownedIds.map(id => {
            const item = B.ITEM_BY_ID[id];
            const setDef = B.ITEM_SETS[item.set];
            return `<div class="owned-item${item.contract ? ' contract' : ''}" title="${item.name}：${B.itemTierDesc(item)}">
              ${itemArtSvg(item, 'small')}
              <span class="oi-text"><b>${item.name}</b><i>${setDef.name} · ${statDeltaHtml(item.stats)}</i></span>
              <em>×${counts[id]}</em>
            </div>`;
          }).join('')
        : '<div class="shop-items-empty">还没有奇物。<br>它们会安静地待在口袋里，一直生效。</div>';
      // 奇物共鸣
      u.shopResonance.innerHTML = B.getSetState(run.items).map(s => {
        let pips = '';
        for (let i = 1; i <= 6; i++) pips += `<i class="${i <= s.count ? 'on' : ''}"></i>`;
        const nextText = s.next ? `下一档 · ${s.next.short}` : '共鸣已全部激活';
        const wished = run.wishSet === s.id;
        const tip = `${s.def.desc}：` + s.def.tiers.map(t => `${t.count}件 ${t.short}`).join('；') +
          (wished ? '。已祈愿：之后刷新的货架必出该套系奇物，点击取消。' : '。点击设为祈愿套系：之后刷新的货架必出该套系奇物。');
        return `<div class="res-row ${s.active.length ? 'active' : ''} ${wished ? 'wished' : ''}" data-set-id="${s.id}" tabindex="0" role="button" aria-pressed="${wished}" style="--sc:${s.def.color}" title="${tip}">
          <span class="res-seal">${s.def.glyph}</span><span class="res-name">${s.def.name}</span>
          <span class="res-pips">${pips}</span><span class="res-count">${s.count}/6</span>
          <span class="res-next">${wished ? '✦ 祈愿中' : nextText}</span>
        </div>`;
      }).join('');
      // 属性面板
      u.shopStats.innerHTML = B.STAT_ORDER.map(k => {
        const m = B.STAT_META[k], v = run.stats[k];
        return `<div class="stat-cell" title="${m.desc}">
          <span class="stat-glyph" style="--sc:${m.color}">${m.glyph}</span>
          <span class="stat-name">${m.name}</span><b>${fmtStatValue(k, v, run)}</b></div>`;
      }).join('');
      // 按钮
      const healPrice = this.game.shopHealPrice(run), rerollPrice = this.game.shopRerollCost(run);
      u.healPrice.textContent = String(healPrice);
      u.rerollPrice.textContent = String(rerollPrice);
      u.btnReroll.disabled = run.gold < rerollPrice;
      u.btnHeal.disabled = shop.healUsed || run.gold < healPrice || run.hp >= run.maxHp;
      u.btnHeal.classList.toggle('used', shop.healUsed);
      if (shop.healUsed) {
        u.healLabel.textContent = '药草茶 · 已饮用';
        u.healPrice.style.display = 'none';
      } else {
        u.healLabel.textContent = `药草茶 · +${B.fmtHp(run.maxHp * 0.25)} 生命`;
        u.healPrice.style.display = '';
      }
      u.btnHeal.title = shop.healUsed ? '本间补给站已购买过药草茶' : (run.hp >= run.maxHp ? '生命已满' : '回复 25% 最大生命，每间补给站限购一次');
      u.nextWaveLabel.textContent = run.mode === 'guard' ? '返回守卫整备' : `前往第 ${shop.nextWave} 波`;
    }

    offerCardHtml(o, i, run) {
      const ti = B.TIERS[o.tier] || B.TIERS[0];
      const style = `--tier:${ti.color};--tier-bg:${ti.bg};--tierglow:${ti.glow}`;
      if (o.bought) {
        return `<article class="shop-card bought" style="${style}">
          <span class="sold-stamp">已购入</span>
          <span class="sold-glyph">✦</span>
          <p>已经放进背包啦。</p>
        </article>`;
      }
      let name, subtitle, desc, icon, statsHtml, kindLabel, schoolHtml = '';
      if (o.kind === 'weapon') {
        const def = B.WEAPON_BY_ID[o.baseId];
        const nums = B.weaponNumbers(def, o.tier);
        name = def.name;
        kindLabel = { ranged: '远程武器', melee: '近战武器', orbit: '环绕武器', aura: '光环武器' }[def.type] || '武器';
        subtitle = `${def.tag} · ${def.rankHint || ''}`;
        desc = def.desc;
        icon = `<span class="shop-weapon-art">${iconOfWeapon(o.baseId)}</span>`;
        const sd = B.WEAPON_SCHOOLS[def.school], scount = B.weaponSchoolCounts(run.inventory)[def.school] || 0;
        const copies = (run.weaponCopies && run.weaponCopies[o.baseId]) || 0;
        if (sd) schoolHtml = `<div class="offer-school" style="--sc:${sd.color}" title="${sd.two}；${sd.four}"><b>${sd.glyph} ${sd.name}</b><span>${scount}/4 件${scount >= 4 ? ' · 4件羁绊已激活' : (scount >= 2 ? ' · 2件羁绊已激活' : '')}</span><em>${copies >= 4 ? '同名专精 ★★' : (copies >= 2 ? '同名专精 ★' : '')}</em></div>`;
        if (o.echo) schoolHtml += `<div class="offer-echo">✦ 回响 · 与你已有的同名同阶，可合成</div>`;
        statsHtml = `
          <span><i>每秒伤害</i><b>${nums.dps}</b></span>
          <span><i>单次伤害</i><b>${nums.dmg}</b></span>
          <span><i>攻击间隔</i><b>${nums.cd}s</b></span>
          <span><i>攻击数量</i><b>×${nums.count}</b></span>`;
      } else {
        const item = B.ITEM_BY_ID[o.baseId];
        const setDef = B.ITEM_SETS[item.set];
        name = item.name;
        kindLabel = o.wish ? `✦ 祈愿 · ${setDef.name}` : (item.contract ? `契约奇物 · ${setDef.name}` : `奇物 · ${setDef.name}`);
        subtitle = item.specialShort ? `特殊奇物 · ${ti.name} · ${setDef.name}系` : (item.contract ? `双刃契约 · ${ti.name} · ${setDef.name}系` : `可叠加 · ${ti.name} · ${setDef.name}系`);
        desc = `“${item.flavor}”`;
        icon = itemArtSvg(item, 'large');
        statsHtml = Object.entries(item.stats).map(([k, v]) => {
          const m = B.STAT_META[k];
          const txt = v > 0 ? `+${v}${m.unit}` : `${v}${m.unit}`;
          return `<span class="${v < 0 ? 'neg' : 'pos'}"><i>${m.name}</i><b>${txt}</b></span>`;
        }).join('');
        if (item.specialShort) statsHtml += `<span class="offer-special"><i>特殊效果</i><b>${item.specialShort}</b></span>`;
      }
      const mergeable = o.kind === 'weapon' && run.inventory.some(w => w.id === o.baseId && w.tier === o.tier && w.tier < 3);
      const specialItem = o.kind === 'item' && !!B.ITEM_BY_ID[o.baseId].specialShort;
      const offerItem = o.kind === 'item' ? B.ITEM_BY_ID[o.baseId] : null;
      const contractItem = !!(offerItem && offerItem.contract);
      const canWeapon = o.kind !== 'weapon' || this.game.canAcquireWeapon(o.baseId, o.tier);
      const canGold = run.gold >= o.price;
      const sp = (run.character && run.character.special) || {};
      const wdef = o.kind === 'weapon' ? B.WEAPON_BY_ID[o.baseId] : null;
      const restricted = !!(wdef && ((sp.allowedTypes && !sp.allowedTypes.includes(wdef.type)) || (sp.allowedSchools && !sp.allowedSchools.includes(wdef.school))));
      const wcap = sp.maxWeapons || 6;
      let btnText;
      if (!canGold) btnText = '灵砂不足';
      else if (!canWeapon) btnText = restricted ? '职业无法装备' : '武器栏已满';
      else btnText = mergeable ? '购买并升阶' : '购买';
      const disabled = !canGold || !canWeapon;
      const noteClass = mergeable ? 'shop-note merge-note' : 'shop-note';
      const noteText = mergeable
        ? `✦ 可合成 → ${B.TIERS[o.tier + 1].name} ${B.TIERS[o.tier + 1].short}`
        : (o.kind === 'weapon' ? '同名同品质的两把会自动合成更高品质'
          : (specialItem ? '特殊效果不叠加，基础属性仍可叠加'
            : (contractItem ? '双刃契约：红色代价持续生效 · 计入套系共鸣' : '奇物效果整局生效 · 同名第4件起属性仅50%')));
      let resTrigger = '';
      if (o.kind === 'item') {
        const itemSet = B.ITEM_BY_ID[o.baseId].set;
        const currentSet = B.getSetState(run.items).find(s => s.id === itemSet);
        if (currentSet && currentSet.next && currentSet.count + 1 === currentSet.next.count) {
          resTrigger = `<div class="res-trigger">✦ 买下即触发 ${currentSet.next.count} 件共鸣：${currentSet.next.short}</div>`;
        }
      }
      return `<article class="shop-card tier-${o.tier}${o.wish ? ' wish-offer' : ''}${contractItem ? ' contract' : ''}${restricted ? ' restricted' : ''}" style="${style}">
        <div class="shop-card-top">
          <span class="tier-chip">${ti.name} ${ti.short}</span>
          <span class="kind-chip">${kindLabel}</span>
          <button class="lock-btn ${o.locked ? 'locked' : ''}" type="button" data-lock-index="${i}" title="${o.locked ? '取消锁定，下一间补给站不再保留' : '锁定，下一间补给站继续保留'}">${o.locked ? '已锁' : '锁定'}</button>
        </div>
        <div class="shop-art">
          <span class="art-halo"></span>
          ${icon}
        </div>
        <div class="shop-card-name"><h3>${name}</h3><span>${subtitle}</span></div>
        <p class="shop-desc">${desc}</p>
        ${schoolHtml}
        <div class="offer-stats ${o.kind === 'item' ? 'item-stats' : ''}">${statsHtml}</div>
        <div class="${noteClass}">${noteText}</div>
        ${resTrigger}
        <button class="buy-btn" type="button" data-buy-index="${i}" ${disabled ? 'disabled' : ''}>
          <span>${btnText}</span><b>${o.price} <i class="coin-glyph">✦</i></b>
        </button>
      </article>`;
    }

    /* ---------------- 灵光升级 ---------------- */
    renderLevelUp() {
      const game = this.game, run = game.run;
      if (!run) return;
      const owner = game.levelActor === 2 && run.ally ? run.ally : run;
      const p2 = owner !== run;
      this.ui.levelupLevel.textContent = (p2 ? 'P2 · ' : '') + String(owner.level);
      this.ui.levelupPending.textContent = owner.pendingLevels > 0 ? `波末待选 ×${owner.pendingLevels}` : '';
      const rr = document.getElementById('btn-levelup-reroll');
      if (rr) {
        const rc = this.game.levelRerollCost(run.wave, owner.levelChoiceRerolls || 0);
        rr.textContent = `↻ 刷新${p2 ? ' P2 ' : ''}灵光 ✦${rc}`; rr.disabled = owner.gold < rc;
        rr.title = `本波刷新基准 + 本次已刷新 ${owner.levelChoiceRerolls || 0} 次；重掷三选一，不消耗选择次数、不推进保底。`;
      }
      const isMech = owner.levelChoices[0] && owner.levelChoices[0].kind === 'mechanic';
      this.ui.levelupSubtitle.textContent = (p2 ? 'P2 灵光 · ' : '') + (isMech
        ? '灵光演化 · 选择一项机制赠予你的芽斗士。'
        : '从三枚灵光中，选择一项赠予你的芽斗士。');
      this.ui.levelupCards.innerHTML = owner.levelChoices.map((c, i) => {
        if (c.kind === 'mechanic') {
          return `
        <button class="upgrade-card mechanic-card" type="button" data-upgrade-index="${i}" data-kind="mechanic" style="--accent:${c.color};--stat:${c.color}">
          <span class="upgrade-num">${i + 1}</span>
          <span class="upgrade-grade-badge mech-badge"><b>机制</b><i>${c.rankLabel} 阶</i></span>
          <span class="upgrade-rays"></span>
          <span class="upgrade-seal">${c.glyph}</span>
          <span class="upgrade-tag">${c.tag}</span>
          <strong>${c.name}</strong>
          <span class="upgrade-effect upgrade-rule">${c.desc}</span>
          <span class="upgrade-formula">${c.upgradeText}</span>
          <span class="upgrade-flavor">“${c.flavor}”</span>
          <span class="upgrade-pick">${c.isNew ? '习得这项机制' : '升至 Ⅱ 阶'} <i>→</i></span>
        </button>`;
        }
        return `
        <button class="upgrade-card grade-${c.gradeKey}" type="button" data-upgrade-index="${i}" data-grade="${c.grade}" style="--accent:${c.gradeColor};--stat:${c.color}">
          <span class="upgrade-num">${i + 1}</span>
          <span class="upgrade-grade-badge"><b>${c.gradeLabel}</b><i>${c.gradeName}</i></span>
          <span class="upgrade-rays"></span>
          <span class="upgrade-seal">${c.glyph}</span>
          <span class="upgrade-tag">${c.categoryName} · 灵光加成</span>
          <strong>${c.name}</strong>
          <span class="upgrade-effect">${c.text}</span>
          <span class="upgrade-formula">${c.formulaText}</span>
          <span class="upgrade-flavor">“${c.flavor}”</span>
          <span class="upgrade-pick">选择这项灵光 <i>→</i></span>
        </button>`;
      }).join('');
    }

    /* ---------------- 结算 ---------------- */
    renderEnd() {
      const game = this.game, run = game.run;
      if (!run) return;
      const win = run.result === 'victory';
      const ch = run.character;
      const u = this.ui;
      const mapDef = B.BIOMES[run.mapId] || B.BIOMES[game.biome] || B.BIOMES.meadow;
      const guard = run.mode === 'guard' && run.guard;
      const gg = run.guard;
      u.endShell.dataset.result = win ? 'victory' : 'defeat';
      u.endMark.textContent = win ? '✦' : '✧';
      if (guard) {
        const stars = win ? (run.guardStars || 1) : 0;
        u.endKicker.textContent = win
          ? `守卫成功 · 三垣圣庭 · ${run.difficulty.name}难度`
          : `灵种熄灭 · 第 ${run.wave} / ${B.GUARD.totalWaves} 波`;
        u.endTitle.textContent = win ? '灵种长明' : '星环黯淡';
        u.endSub.textContent = win
          ? '十五波敌潮退去，三垣的灯仍然亮着。灵种在圣庭中心安稳呼吸。'
          : '星环熄灭了，但种子还在土里。整理防线，下一次再把它守住。';
        u.endMark.textContent = win ? '★'.repeat(stars) : '✧';
      } else {
        u.endKicker.textContent = win ? `凯旋 · ${mapDef.name} · ${run.difficulty.name}难度` : `倒在第 ${run.wave} 波 · ${mapDef.name}`;
        u.endTitle.textContent = win ? '萤野重归宁静' : '萤火暂熄';
        u.endSub.textContent = win
          ? '凋零之王倒下了。第一缕晨光穿过菌林，落在你的叶尖。'
          : '别灰心。每一片被风吹落的叶子，都会在下一个春天重新发芽。';
      }
      if (run.retryCount > 0) u.endSub.textContent += ` · 本局已重试 ${run.retryCount} 次`;
      u.btnRetry.classList.toggle('hidden', !(run.result === 'defeat' && !!this.game.retrySnapshot));
      const weapons = {};
      for (const w of run.inventory) {
        const key = `${w.id}|${w.tier}`;
        weapons[key] = (weapons[key] || 0) + 1;
      }
      const weaponHtml = Object.entries(weapons).map(([key, count]) => {
        const [id, tierStr] = key.split('|'); const tier = Number(tierStr);
        const def = B.WEAPON_BY_ID[id], ti = B.TIERS[tier];
        return `<span class="end-weapon" style="--tier:${ti.color}" title="${def.name} · ${ti.name}">${iconOfWeapon(id)}${count > 1 ? `<i>×${count}</i>` : ''}</span>`;
      }).join('');
      u.endCharacter.innerHTML = `
        <div class="end-por">${avatarSvg(ch)}</div>
        <div class="end-char-info">
          <span class="kicker">${win ? (guard ? '灵种的守卫者' : '凯旋的芽斗士') : '仍在生长的芽斗士'}</span>
          <h3>${ch.name}<small>${ch.title}</small></h3>
          <p>${ch.blurb}</p>
          <div class="end-build"><div class="end-weapons">${weaponHtml}</div><span class="end-build-text">${run.items.length} 件奇物 · ${run.level} 级灵光</span></div>
        </div>`;
      const stats = guard ? [
        ['守卫波次', `${win ? B.GUARD.totalWaves : run.wave}`, `/ ${B.GUARD.totalWaves}`],
        ['灵种生命', `${Math.max(0, Math.ceil(gg.core.hp))}`, `/ ${gg.core.maxHp}`],
        ['击退敌潮', fmtNum(run.totalKills), '只'],
        ['获得灵晶', fmtNum(gg.crystalsEarned || 0), ''],
        ['防线崩解', fmtNum(gg.linesBroken || 0), '次'],
        ['守卫评级', win ? '★'.repeat(run.guardStars || 1) : '—', win ? `${run.guardStars || 1} 星` : '']
      ] : [
        ['抵达波次', `${win ? B.TOTAL_WAVES : run.wave}`, `/ ${B.TOTAL_WAVES}`],
        ['击败敌人', fmtNum(run.totalKills), '只'],
        ['收集灵砂', fmtNum(run.totalGold), ''],
        ['造成伤害', fmtNum(run.damageDealt), ''],
        ['冒险用时', fmtTime(run.timePlayed), ''],
        ['探索世界', mapDef.name, `· ${run.difficulty.name}`]
      ];
      if (!guard && run.mode === 'coop' && run.ally) {
        const a = run.ally;
        stats.push(['P2 同行芽灵', `${a.character.name} · Lv.${a.level}`, '']);
        stats.push(['P2 独立灵砂', fmtNum(a.gold || 0), '']);
        stats.push(['P2 装备', `${(a.inventory || []).length} 武器`, `${(a.items || []).length} 奇物`]);
      }
      u.endStats.innerHTML = stats.map(([label, value, unit]) => `
        <div class="end-stat"><span>${label}</span><strong>${value}<small>${unit}</small></strong></div>`).join('');
    }

    /* ---------------- 横幅与提示 ---------------- */
    showBanner(title, sub, type) {
      const el = this.ui.waveBanner;
      const kickers = { wave: 'WAVE INCOMING', boss: 'BOSS ALERT', clear: 'AREA SECURED', danger: 'WARNING' };
      let kicker = kickers[type] || 'GLOWFIELD';
      if (type === 'wave') {
        const m = String(title).match(/\d+/);
        kicker = `WAVE ${m ? String(m[0]).padStart(2, '0') : '01'}`;
      }
      this.ui.bannerKicker.textContent = kicker;
      this.ui.bannerTitle.textContent = title;
      this.ui.bannerSub.textContent = sub || '';
      el.classList.remove('show');
      void el.offsetWidth;
      el.dataset.type = type || 'wave';
      el.classList.add('show');
      if (this._bannerTimer) clearTimeout(this._bannerTimer);
      this._bannerTimer = setTimeout(() => { el.classList.remove('show'); }, type === 'boss' ? 3100 : 2550);
    }

    showToast(message, type) {
      type = type || 'info';
      const icons = { merge: '✦', warn: '!', heal: '+', good: '✓', info: '·' };
      const node = document.createElement('div');
      node.className = `toast toast-${type}`;
      const icon = document.createElement('i'); icon.textContent = icons[type] || '·';
      const span = document.createElement('span'); span.textContent = message;
      node.append(icon, span);
      this.ui.toastStack.appendChild(node);
      requestAnimationFrame(() => node.classList.add('show'));
      this._toasts.push(node);
      while (this._toasts.length > 4) { const old = this._toasts.shift(); if (old && old.parentNode) old.remove(); }
      setTimeout(() => {
        node.classList.remove('show'); node.classList.add('out');
        setTimeout(() => {
          if (node.parentNode) node.remove();
          const i = this._toasts.indexOf(node); if (i >= 0) this._toasts.splice(i, 1);
        }, 300);
      }, 2900);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.BUD.app = new App();
    window.BUD.app.init();
  });

  B.App = App;
  B.avatarSvg = avatarSvg;
  B.itemArtSvg = itemArtSvg;
})(window.BUD);
