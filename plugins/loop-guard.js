// Breaks repetition loops: when the same tool call returns the same output for the third time in a row,
// the model gets a short note instead of the repeated output. Calls are never blocked.
const LIMIT = 3

export default {
  id: "loop-guard",
  setup: async (ctx) => {
    const last = new Map()
    await ctx.tool.hook("execute.after", (event) => {
      const outcome = event.status === "completed" ? event.result?.content : event.error?.message
      const key = JSON.stringify([event.tool, event.input, outcome])
      const seen = last.get(event.sessionID)
      const count = seen?.key === key ? seen.count + 1 : 1
      last.delete(event.sessionID)
      last.set(event.sessionID, { key, count })
      if (last.size > 200) last.delete(last.keys().next().value)
      if (count < LIMIT || event.status !== "completed") return
      const text = `[loop-guard] You have now made this exact ${event.tool} call ${count} times in a row and the output was identical each time, so it is not repeated here. Do not make this call again. State what the earlier output already tells you, then take a different step, or give the user your answer. If you are waiting for something to finish, use one longer wait.`
      event.result = { ...event.result, content: [{ type: "text", text }] }
    })
  },
}
