// htm = JSX-ähnliche Syntax ohne Build-Schritt.
// html`<div className="p-4">${x}</div>`  entspricht  <div className="p-4">{x}</div>
// Komponenten: html`<${Card} title="…" />`, schließen mit <//>
import { createElement } from 'react';
import htm from 'htm';

export const html = htm.bind(createElement);
