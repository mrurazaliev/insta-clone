import type { Page } from '@playwright/test';

// Returns every visible text on the page whose contrast with its background is below 4.5 : 1.
export function lowContrast(page: Page) {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;

    // any CSS colour -> [r, g, b, alpha]
    function rgba(colour: string) {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = colour;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255];
    }

    function luminance([r, g, b]: number[]) {
      const [x, y, z] = [r!, g!, b!].map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * x! + 0.7152 * y! + 0.0722 * z!;
    }

    // the colour behind the text: half-transparent layers are mixed with what is under them
    function background(element: Element | null): number[] {
      if (!element) return rgba(getComputedStyle(document.documentElement).colorScheme === 'dark' ? '#000' : '#fff');

      const colour = rgba(getComputedStyle(element).backgroundColor);
      const alpha = colour[3]!;
      if (alpha === 1) return colour;

      const under = background(element.parentElement);
      return [0, 1, 2].map((i) => colour[i]! * alpha + under[i]! * (1 - alpha));
    }

    const problems: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement!;
      const text = node.textContent!.trim();
      const box = element.getBoundingClientRect();
      // hidden text and text kept only for screen readers is not drawn
      if (!text || box.width <= 1 || !element.checkVisibility({ visibilityProperty: true })) continue;
      if (element.closest('script, style, nextjs-portal')) continue;

      const [a, b] = [luminance(rgba(getComputedStyle(element).color)), luminance(background(element))];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) problems.push(`${ratio.toFixed(2)} "${text.slice(0, 40)}"`);
    }

    return problems;
  });
}
