export function sheetView(title: string, body: string, entering: boolean): string {
  return `
    <div class="sheet ${entering ? 'enter' : ''}">
      <button class="sheet-backdrop" data-act="panel-close" tabindex="-1" aria-hidden="true"></button>
      <div class="modal" role="dialog" aria-modal="true" aria-label="${title}">
        <div class="modal-head">
          <b>${title}</b>
          <button class="icon-btn" data-act="panel-close" aria-label="Kapat">✕</button>
        </div>
        ${body}
      </div>
    </div>`;
}
