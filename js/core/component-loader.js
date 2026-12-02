/**
 * Asynchronously loads all HTML fragments referenced by `[data-component]`
 * (including nested components) and dispatches `components:loaded` once ready.
 *
 * @param {ParentNode} [root=document]
 * @param {number} [depth=0]
 * @returns {Promise<number>} Total number of loaded component fragments.
 */
export async function loadComponents(root = document, depth = 0) {
  if (depth > 10) {
    console.warn('[component-loader] Max nesting depth reached.');
    return 0;
  }

  const placeholders = Array.from(root.querySelectorAll('[data-component]'));
  if (placeholders.length === 0) {
    if (depth === 0) {
      document.dispatchEvent(new CustomEvent('components:loaded', { detail: { count: 0 } }));
    }
    return 0;
  }

  const results = await Promise.all(
    placeholders.map(async (el) => {
      const path = el.getAttribute('data-component');
      if (!path) return { el, html: '' };

      const res = await fetch(path);
      if (!res.ok) {
        throw new Error(`Failed to load component "${path}": ${res.status} ${res.statusText}`);
      }
      const html = await res.text();
      return { el, html };
    })
  );

  const insertedContainers = [];

  for (const { el, html } of results) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();

    if (el.hasAttribute('data-keep-wrapper')) {
      el.removeAttribute('data-component');
      el.appendChild(tpl.content);
      insertedContainers.push(el);
    } else {
      const parent = el.parentNode;
      if (!parent) continue;
      el.replaceWith(tpl.content);
      insertedContainers.push(parent);
    }
  }

  let nestedCount = 0;
  const uniqueParents = Array.from(new Set(insertedContainers));
  for (const container of uniqueParents) {
    nestedCount += await loadComponents(container, depth + 1);
  }

  const totalCount = results.length + nestedCount;
  if (depth === 0) {
    document.dispatchEvent(new CustomEvent('components:loaded', { detail: { count: totalCount } }));
  }
  return totalCount;
}
