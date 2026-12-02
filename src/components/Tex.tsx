import katex from 'katex';
import 'katex/dist/katex.min.css';

const cache = new Map<string, string>();

function render(math: string, block: boolean): string {
  const key = `${block ? 'B' : 'I'}${math}`;
  let html = cache.get(key);
  if (!html) {
    html = katex.renderToString(math, {
      displayMode: block,
      throwOnError: false,
      strict: 'ignore',
      output: 'htmlAndMathml',
    });
    cache.set(key, html);
  }
  return html;
}

/** LaTeX ifadesini KaTeX ile çizer. block = ayrı satırda, ortalanmamış görüntü biçimi. */
export function Tex({ math, block = false, className = '' }: { math: string; block?: boolean; className?: string }) {
  if (block) return <div className={`tex-block ${className}`} dangerouslySetInnerHTML={{ __html: render(math, true) }} />;
  return <span className={`tex ${className}`} dangerouslySetInnerHTML={{ __html: render(math, false) }} />;
}
