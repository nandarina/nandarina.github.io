---
title: "What a validation error can tell me"
description: "Looking past accuracy to inspect the mistakes a small classifier makes."
topic: "AI"
kind: "Experiment notes"
reading_time: "6 min"
art: "vision"
demo: true
permalink: "/blog/validation-errors/"
---
## A score hides a lot

Two classifiers can have similar accuracy and make very different mistakes. Looking at individual errors can reveal ambiguity, class imbalance, or a mismatch between training and validation data.

## A simple inspection plan

- Keep the validation set separate from training.
- Group errors by actual and predicted class.
- Inspect both confident mistakes and uncertain predictions.
- Record observations before changing the model.

## A question, not a result

The example Tiny Vision Lab project is a place to imagine this workflow. This demo does not claim a trained model or measured accuracy.

[View the example project](/projects/tiny-vision/).
