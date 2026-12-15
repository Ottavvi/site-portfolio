'use strict';

// Caixa de diálogo baseada em Promises:
//   await UI.say('Nome', 'Texto')                -> espera o jogador apertar Enter
//   const i = await UI.choose('Nome', 'Texto', ['A', 'B'])  -> índice escolhido (-1 = cancelou)
const UI = {
  active: false,
  count: 0,
  sel: 0,
  options: [],
  opts: {},
  resolve: null,
  timer: null,
  els: null,

  init() {
    this.els = {
      box: document.getElementById('dialog'),
      speaker: document.getElementById('speaker'),
      text: document.getElementById('text'),
      list: document.getElementById('choices'),
      hint: document.getElementById('hint'),
    };
    this.els.box.addEventListener('click', (e) => {
      if (!this.active) return;
      const li = e.target.closest('li');
      if (this.options.length) {
        if (!li) return;
        const i = Number(li.dataset.i);
        if (!this.options[i].disabled) this.close(i);
      } else if (this.typing) {
        this.finishTyping();
      } else {
        this.close();
      }
    });
  },

  // Texto aparecendo letra por letra (só nas falas sem opções)
  typeText(text) {
    clearInterval(this.typer);
    const el = this.els.text;
    this.typing = true;
    this.fullText = text;
    let i = 0;
    el.textContent = '';
    this.typer = setInterval(() => {
      i = Math.min(text.length, i + 2);
      el.textContent = text.slice(0, i);
      if (i >= text.length) this.finishTyping();
    }, 22);
  },

  finishTyping() {
    clearInterval(this.typer);
    this.typing = false;
    this.els.text.textContent = this.fullText;
    this.els.hint.hidden = false;
  },

  say(speaker, text, opts = {}) {
    return new Promise((res) => this.open(speaker, text, [], res, opts));
  },

  choose(speaker, text, options, opts = {}) {
    return new Promise((res) => this.open(speaker, text, options, res, opts));
  },

  setText(text) {
    this.els.text.textContent = text || '';
    this.els.text.hidden = !text;
  },

  open(speaker, text, options, resolve, opts) {
    this.active = true;
    this.count++;
    this.resolve = resolve;
    this.opts = opts;
    this.options = options.map((o) => (typeof o === 'string' ? { label: o } : o));

    const { box, speaker: sp, list, hint } = this.els;
    sp.textContent = speaker || '';
    sp.hidden = !speaker;
    this.setText(text);

    list.innerHTML = '';
    this.options.forEach((o, i) => {
      const li = document.createElement('li');
      li.textContent = o.label;
      li.dataset.i = i;
      if (o.disabled) li.classList.add('disabled');
      li.addEventListener('mouseenter', () => { if (!o.disabled && this.active) this.setSel(i); });
      list.appendChild(li);
    });
    list.hidden = !this.options.length;
    list.classList.toggle('cols', this.options.length > 3);
    hint.hidden = this.options.length > 0;
    box.hidden = false;
    clearInterval(this.typer);
    this.typing = false;
    if (!this.options.length && !opts.auto && text && typeof setInterval === 'function') {
      hint.hidden = true;
      this.typeText(text);
    }

    clearTimeout(this.timer);
    if (this.options.length) {
      const first = this.options.findIndex((o) => !o.disabled);
      this.setSel(first < 0 ? 0 : first);
    }
    if (opts.auto) this.timer = setTimeout(() => this.close(), opts.auto);
  },

  setSel(i) {
    this.sel = i;
    [...this.els.list.children].forEach((li, j) => li.classList.toggle('sel', j === i));
    if (this.opts.onFocus) this.opts.onFocus(i);
  },

  move(d) {
    const n = this.options.length;
    let i = this.sel;
    for (let k = 0; k < n; k++) {
      i = (((i + d) % n) + n) % n;
      if (!this.options[i].disabled) { this.setSel(i); return; }
    }
  },

  key(k, repeat) {
    if (!this.options.length) {
      if ((k === 'ok' || k === 'back') && !repeat) {
        if (this.typing) this.finishTyping();
        else this.close();
      }
      return;
    }
    const cols = this.options.length > 3 ? 2 : 1;
    if (k === 'up') this.move(-cols);
    else if (k === 'down') this.move(cols);
    else if (k === 'left' && cols > 1) this.move(-1);
    else if (k === 'right' && cols > 1) this.move(1);
    else if (k === 'ok' && !repeat) {
      if (!this.options[this.sel].disabled) this.close(this.sel);
    } else if (k === 'back' && !repeat && this.opts.cancel) this.close(-1);
  },

  close(value) {
    if (!this.active) return;
    clearTimeout(this.timer);
    clearInterval(this.typer);
    this.typing = false;
    this.active = false;
    this.els.box.hidden = true;
    const r = this.resolve;
    this.resolve = null;
    r(value);
  },
};
