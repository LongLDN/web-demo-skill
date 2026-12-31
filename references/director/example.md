# Worked brief

A content editor wants to see how to find the leading blog post for the last month. They want both formats in 35 seconds, no separate weekly walkthrough and a quiet playful track. The test dashboard below uses fictional data. Replace its address, labels, claims and selectors with observed evidence. The example URL is a placeholder.

```json
{
  "name": "Grove Analytics",
  "mode": "proof",
  "duration": 35,
  "url": "http://localhost:5173",
  "fps": 30,
  "accent": "#a2f5ce",
  "sound": {
    "music": "bounce",
    "musicVolume": 48,
    "sfxVolume": 32,
    "seed": 174
  },
  "must": [
    "overview",
    "month",
    "filter",
    "report",
    "close"
  ],
  "avoid": [
    "weekly"
  ],
  "scenes": [
    {
      "id": "overview",
      "role": "hook",
      "caption": "Which blog post brings in the most traffic?",
      "focus": "#traffic",
      "priority": 4
    },
    {
      "id": "weekly",
      "role": "action",
      "caption": "Check this week",
      "action": "click",
      "selector": "#week"
    },
    {
      "id": "month",
      "role": "action",
      "caption": "Switch to the last 30 days",
      "action": "click",
      "selector": "#month",
      "waitFor": "#month.active",
      "focus": "#traffic",
      "priority": 5
    },
    {
      "id": "volume",
      "role": "proof",
      "caption": "June brought in 20,050 visits",
      "after": [
        "month"
      ],
      "focus": "#traffic",
      "priority": 2
    },
    {
      "id": "filter",
      "role": "action",
      "caption": "Type “blog” to narrow the list",
      "action": "type",
      "selector": "#query",
      "value": "blog",
      "focus": "#pages",
      "after": [
        "month"
      ],
      "priority": 5
    },
    {
      "id": "ranking",
      "role": "proof",
      "caption": "The design post leads with 7,218 views",
      "focus": "#rows tr:first-child",
      "after": [
        "filter"
      ],
      "priority": 2
    },
    {
      "id": "report",
      "role": "proof",
      "caption": "Open its report to check the 36% share",
      "action": "click",
      "selector": "#rows tr:first-child button",
      "waitFor": "#detail[open]",
      "focus": "#detail",
      "after": [
        "filter"
      ],
      "priority": 5
    },
    {
      "id": "close",
      "role": "close",
      "caption": "Start with the design post.",
      "priority": 3
    }
  ],
  "masks": [
    ".customer-email"
  ]
}
```

## Rules for new projects

- The top-level name is the product name, up to 48 characters. Use a six-digit hexadecimal accent. The music seed is a positive integer. Levels are percentages.
- Each candidate has a short unique id made of letters, digits, dashes or underscores, a role of hook, action, proof or close, and a caption of at most 100 characters. A close is a title card and uses no browser action. Put priorities between 1 and 5. Higher priority gets more time and a better chance of inclusion.
- The action field defaults to view. click, hover, scroll and type each take one unique Playwright selector. type also takes value, 1–32 characters of synthetic demo text. It fills successive prefixes and records the intermediate results. Use a new scene for the next action.
- waitFor is a selector that must be visible after the action. focus is the final region to bring into view. delay is the optional settle time in milliseconds. Use a short delay and prefer a meaningful waitFor selector.
- after lists earlier prerequisites. The planner can drop any optional scene, so declare every state-changing dependency. must and avoid take arrays of candidate IDs. Omit excluded features entirely if their names should not appear in the working files.
- Keep the scene order meaningful. For the sample, the report depends on the filter and the filter depends on the month. The weekly toggle can be omitted without changing the result. If the buyer excludes changing the date range but requires a monthly report, find a page with the month already selected or report the conflict.

The 35 second example contains 1,050 frames at 30 fps. The report begins at 24.4 seconds. The end card starts at approximately 31.73 seconds.

## A shorter cut in Vietnamese

For an 18 second vertical request about the leading post, keep overview, month, filter, ranking and report in must. Remove the optional total and closing card, and keep weekly excluded. Protect ranking explicitly. If two optional shots have equal weight, the earlier one wins a tight budget. Use these captions in order.

1. Bài blog nào có nhiều lượt xem nhất?
2. Chọn 30 ngày qua
3. Nhập “blog” để lọc bài viết
4. Bài về thiết kế dẫn đầu với 7.218 lượt xem
5. Mở báo cáo để xem tỷ lệ 36%

At 30 fps the cut has 540 frames. Choose tall at render time.
