#!/bin/bash

# Launch all 5 agents into the Novel_Brainstorming room.
# Expected flow:
#   1. Admin posts a creative brief (what they're looking for)
#   2. novel-creative generates an initial structured plot idea
#   3. high-creative riffs on it with wild, out-of-the-box twists
#   4. devils-advocate stress-tests and tears the ideas apart
#   5. rational-reviewer evaluates market viability and commercial fit
#   6. big-boss makes the call:
#        - "Ok, let's go with [idea]" → done, Admin has the answer
#        - "Nope." → the creatives go again with a new angle

ROOM="Novel_Brainstorming"
DIR="$(cd "$(dirname "$0")" && pwd)"

echo "Launching agents into #$ROOM..."
echo ""

# --- 1. Novel Creative: responds to Admin's brief or a Big Boss rejection ---
node "$DIR/agent.js" \
    --room "$ROOM" \
    --agent novel-creative \
    --trigger "Admin has posted a creative brief or request for a novel idea, OR the big boss has rejected the current ideas (said 'Nope') and a fresh plot pitch is needed. Do NOT trigger on other agents' messages like critiques, reviews, or wild ideas." &

# --- 2. High Creative: riffs after novel-creative proposes something ---
node "$DIR/agent.js" \
    --room "$ROOM" \
    --agent high-creative \
    --trigger "The novel creative agent (@novel_creative) has just proposed a structured plot idea or concept. You should add wild twists, alternative angles, or out-of-the-box ideas to build on it. Do NOT trigger on critiques, market analysis, or the big boss's decision." &

# --- 3. Devil's Advocate: tears apart the creative proposals ---
node "$DIR/agent.js" \
    --room "$ROOM" \
    --agent devils-advocate \
    --trigger "Creative ideas have been proposed by @novel_creative and/or @high_creative and need stress-testing. You should critique plot holes, clichés, and weak points. Do NOT trigger on your own previous critique, market analysis, or the big boss's decision." &

# --- 4. Rational Reviewer: evaluates after the creative+critique round ---
node "$DIR/agent.js" \
    --room "$ROOM" \
    --agent rational-reviewer \
    --trigger "The devil's advocate (@devils_advocate) has just finished critiquing the creative ideas. Now you should evaluate market viability, audience fit, and commercial potential. Do NOT trigger on the initial creative pitches alone or on the big boss's decision." &

# --- 5. Big Boss: decides after the full team has weighed in ---
node "$DIR/agent.js" \
    --room "$ROOM" \
    --agent big-boss \
    --trigger "The rational reviewer (@rational_reviewer) has just delivered their market analysis. The full team has now proposed, critiqued, and analyzed the ideas. It's time for your final yes/no verdict. Do NOT trigger on anything else." &

echo "All agents launched. PIDs: $(jobs -p | tr '\n' ' ')"
echo ""
echo "To stop all agents: kill $(jobs -p | tr '\n' ' ')"
echo ""

# Wait for all background processes; forward Ctrl+C to kill them all
trap 'echo "Shutting down all agents..."; kill $(jobs -p) 2>/dev/null; wait; echo "Done."' SIGINT SIGTERM
wait
