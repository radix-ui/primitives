type CSSModuleClasses = { readonly [key: string]: string };

declare module '*.module.css' {
  const classes: CSSModuleClasses;
  export default classes;
}

declare module '*.css' {}

declare module '*.mp3' {
  const src: string;
  export default src;
}
