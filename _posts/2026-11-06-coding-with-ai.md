---
title: "Building with AI, then reading every line"
description: "A small workflow for turning generated code into something I can explain."
topic: "Development"
kind: "Build log"
reading_time: "7 min"
art: "loop"
demo: true
permalink: "/blog/coding-with-ai/"
---
## A prototype is a starting point

An AI coding tool can make it easier to begin, but working code and understood code are different milestones.

## A small review loop

1. Describe one behavior and one concrete example.
2. Read the generated change before running it.
3. Trace the input through the important functions.
4. Check an ordinary case, an edge case, and a failure case.
5. Rewrite the explanation in my own words.

## A better stopping rule

I would like to be able to explain the code, change it intentionally, and recognize when it fails. A polished interface alone does not answer those questions.

[See the example Study Loop project](/projects/study-loop/).
