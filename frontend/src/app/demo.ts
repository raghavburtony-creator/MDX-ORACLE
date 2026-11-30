/** A reply is demo output only when the backend says so explicitly. */
export function isDemoReply(reply: { demo?: boolean }): boolean {
  return reply.demo === true;
}
