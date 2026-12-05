/// <reference types="vite/client" />

// @fontsource/big-shoulders-display is the one font package whose export map has no "./*.css" key (gate PYG-1 uses it), so its css files can only be imported WITHOUT the ".css" ("latin-700" is found as "latin-700.css"). TypeScript does not know that such an import is a stylesheet, so it is said here, for this package only.
declare module "@fontsource/big-shoulders-display/*"
