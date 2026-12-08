/**
 * Runtime design tokens, emitted in a nonce'd <style> tag (see app/layout.tsx).
 * Tailwind utilities cover layout; these vars drive glass surfaces, easing and
 * the palette mapping so you can retheme in one place.
 */
export const tokensCss = `
:root{
  --c-white:#FFFFFF;
  --c-pink:#EE4A5E;
  --c-pink-soft:#F07A82;
  --c-pink-hot:#FF5C67;
  --c-dusk:#7995BA;
  --c-mist:#DADAE2;
  --c-ink:#0D1128;
  --c-night:#080B1F;
  --c-night-soft:#161C3E;
  --c-maroon:#4A1E29;
  --c-plum:#491E3C;
  --c-peach:#EFCB97;
  --c-card:#FDF3F3;
  --c-tag:#F8E5E7;
  --c-muted:#6F6D88;

  --glass-bg:rgba(8,11,31,.34);
  --glass-blur:13px;
  --glass-dark:rgba(0,0,0,.5);
  --glass-dark-blur:30px;

  --ease-out:cubic-bezier(.215,.61,.355,1);
  --ease-in-out:cubic-bezier(.645,.045,.355,1);
  --ease-back:cubic-bezier(.17,.67,.3,1.33);

  --radius-box:12px;
  --radius-btn:10px;
  --radius-card:24px;
  --gutter:12px;
  --header-h:95px;
}
`;
