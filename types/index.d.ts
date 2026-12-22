declare module 'claude-code' {
  interface PluginState {
    monet: {
      /** The calls whose picture is appearing right now, by tool_use_id. */
      revealing: string[]
      /** The call that made the newest picture, for an edit; '' before the first. */
      last: string
    }
  }
}
