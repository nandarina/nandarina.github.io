# nandarina.github.io

An English personal homepage and learning notebook, built with Jekyll and hosted on GitHub Pages.

## Pages

- `/`: About, with an introduction and recent notes.
- `/projects/`: Project portfolio with independent case-study pages.
- `/blog/`: Searchable writing filtered by AI, Math, Algorithms, Development, or Certification.

The custom presentation lives in `_layouts/notebook.html`, `_layouts/note.html`, and `assets/css/notebook.css`. Jekyll infrastructure from the original Chirpy theme remains available; the new pages do not load its sidebar or JavaScript.

## Write a note

See [the writing guide](docs/WRITING.md). Previous posts are kept unpublished in `_drafts/`. Education, awards, and project details can be added to `index.html` when ready.

## Run locally

Install Ruby 3.1+ and Bundler, then:

```sh
bundle install
bundle exec jekyll serve
```

Visit the local URL printed by Jekyll. Pushes to `main` use `.github/workflows/jekyll.yml` to build and deploy to GitHub Pages.

## Design preview

Three demo projects and six demo posts illustrate the finished layout. They are explicitly marked as samples. See the writing guide to replace them and to generate a local preview without Ruby.

## Verification

Liquid and Markdown preview generation, JavaScript syntax, local links, and browser navigation/search/filter checks have been completed. The full Jekyll build requires Ruby/Bundler, which are not installed in this editing environment.

## PHP writing backend

The frontend reads public notes from a custom PHP API on Cafe24. WordPress is not used for writing or storage. The new backend uses separate `portfolio_` tables and its own administrator page. See [installation and API guide](docs/BACKEND.md). Real credentials stay in a private server-side config file and are never committed.

Create the upload bundle with `python tools/package-backend.py`. Backend files are excluded from GitHub Pages. Cafe24 installation is a separate step that requires owner access.
