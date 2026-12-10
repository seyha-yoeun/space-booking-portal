/** Mock mode: seed the development mock when the server starts, so its data is relative to start-up time. */
export default defineNitroPlugin(() => {
  preloadUpstream()
})
