---
title: "Why BFS finds the shortest path"
description: "Working through the queue invariant, one layer at a time."
topic: "Algorithms"
kind: "Study notes"
reading_time: "5 min"
art: "grid"
demo: true
permalink: "/blog/bfs-shortest-path/"
---
## The question

Why does breadth-first search find the shortest path in an unweighted graph?

## The queue is doing the important work

BFS explores vertices in order of their distance from the start. When a vertex at distance `d` is removed from the queue, a newly discovered neighbor receives distance `d + 1`.

A shorter route would have had to come through an earlier layer, which BFS has already explored. This argument depends on every edge having the same cost.

```python
from collections import deque

def distances(graph, start):
    distance = {start: 0}
    queue = deque([start])
    while queue:
        node = queue.popleft()
        for neighbor in graph[node]:
            if neighbor not in distance:
                distance[neighbor] = distance[node] + 1
                queue.append(neighbor)
    return distance
```

## A detail worth remembering

Mark a node when adding it to the queue. Waiting until it is removed can cause the same node to be enqueued repeatedly.
