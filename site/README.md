# Documentation site

The site uses the private package `@brianhung/docs-ui`. The library and its
tests use public dependencies. From the repository root, run

```sh
npm install --ignore-scripts
node build.js
npm test
npm run check:api
```

To build the site as well, configure the `@brianhung` scope for GitHub
Packages and authenticate with read access. Then run `npm ci` and
`npm run build` in this directory.
