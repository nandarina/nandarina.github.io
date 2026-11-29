# Writing and projects

For new live blog posts, use the custom PHP administrator after Cafe24 installation.
See [backend setup](BACKEND.md). The Markdown instructions below are for static
notes and the existing design samples.

## Blog posts

Create `_posts/YYYY-MM-DD-short-title.md`:

```yaml
---
title: A clear title
description: A short explanation of the note.
topic: AI
kind: Study notes
reading_time: 5 min
permalink: /blog/short-title/
---
```

Supported topic filters: AI, Math, Algorithms, Development, Certification. Use one of these exact labels. The optional `kind` describes the form, such as Paper notes or Build log. Write the body in Markdown. Suggested headings: What I learned, My understanding, Questions, References. Set `math: true` to enable MathJax. Inline math uses `$...$`; display math uses `$$...$$`.

## Projects

Create `_projects/project-name.md` with title, description, kind, stack, number, and art in front matter. Choose orbit, vision, or loop for art. Every project automatically appears in Projects; the first two by number appear on About. Project pages use Overview, My role, Approach, Results, and Links. They are separate from blog posts.

## Demo content

Three projects and six posts are design samples, marked `demo: true`. Replace them with real content and remove the demo flag. Then set `design_preview: false` in `_config.yml` to remove the global disclosure. No fictional academic credentials or awards have been added. Older writing remains unpublished in `_drafts/`.

## Local preview

The authoritative build uses Ruby: `bundle install` then `bundle exec jekyll serve`.

For a design preview without Ruby:

```sh
npm install --prefix preview --no-save --ignore-scripts --package-lock=false liquidjs marked yaml
node tools/build-preview.cjs
python -m http.server 4173 --bind 127.0.0.1 --directory preview
```

Visit http://127.0.0.1:4173/. Re-run the preview builder after source changes. This uses the source Liquid templates and Markdown, but does not run Jekyll plugins or Sass. The preview folder is ignored by Git and excluded from Jekyll output.
