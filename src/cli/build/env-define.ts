/** Client code sees only the public values. `process.env` becomes that object, so any other name reads undefined. */
export function envDefine(publicEnv: Record<string, string>): Record<string, string> {
  return { "process.env": JSON.stringify(publicEnv) };
}
