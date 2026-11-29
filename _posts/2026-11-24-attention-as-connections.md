---
title: "Thinking about attention as connections"
description: "A visual intuition for queries, keys, and values — and the questions that remain."
topic: "AI"
kind: "Paper notes"
reading_time: "8 min"
art: "orbit"
demo: true
permalink: "/blog/attention-as-connections/"
---
## A useful starting point

Attention lets a position combine information from other positions. I find it helpful to imagine each token asking a question, comparing it with available keys, and then mixing the corresponding values.

## Three different jobs

- **Query:** what information am I looking for?
- **Key:** what information can this position match?
- **Value:** what information will be passed along?

This is an intuition, not a literal explanation of what every learned dimension represents. The vectors are learned representations.

## Questions to revisit

Why scale the dot product? What changes when several attention heads are used? Working through a small numerical example is a good next step.

## Reference

[Vaswani et al., Attention Is All You Need](https://arxiv.org/abs/1706.03762).
