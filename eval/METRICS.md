# Checking decisions and actions

These short synthetic meetings test specific cases, including corrections, missed owners and relative dates. One person wrote both sets. The development cases informed the checks. The second set was seen during earlier work, so it cannot measure performance on unseen meetings. Each saved result comes from one pass with `qwen2.5-coder:7b`.

| Reference and recorded output | Meetings | Decisions matched / expected | Actions matched / expected | Unsupported suggestions |
| --- | ---: | ---: | ---: | ---: |
| [Development](dev.json) · [output](results/dev.jsonl) | 14 | 9/9 | 13/13 | 11 |
| [Second set](held.json) · [output](results/held.jsonl) | 6 | 2/4 | 3/6 | 9 |

The development pass matched all expected titles but assigned one action to the wrong person. The second pass returned four actions. One had no match and no flag. Neither set measures summary quality.

## Reproduce the counts

Run these commands from the repository root with Python. Scoring reads the recorded outputs without starting Ollama.

```sh
python -m eval.score dev
python -m eval.score held-sample
```

To collect new results, start local Ollama with the model installed and run `python -m eval.run dev-4b qwen2.5-coder:7b`, then `python -m eval.score dev-4b`. New runs write to `review/logs/` and refuse to overwrite an existing log. The extra cases in [dev-v2.json](dev-v2.json) are separate.

## Scoring

Each reference row contains a title, date, transcript lines, decisions and actions. Source lines start at one. Action labels include owner and date. An empty owner means unassigned and a null date means no deadline.

[The scorer](score.py) pairs items within the same meeting and type by word overlap. It ignores case, repeated words and common function words. It rejects pairs that disagree on the presence of a negation. It takes the highest remaining score of at least 0.60 until no more pairs qualify. Each item pairs once. This can miss paraphrases or credit a change in meaning.

The match counts above compare titles. The scorer checks the source line, quote, owner and date separately. It counts a returned item as wrong if any of those checks fail or its title has no match. Review flags cover explicit reasons and missing lines. A missing item cannot trigger a flag. Unsupported suggestions sit outside the decision and action lists.
