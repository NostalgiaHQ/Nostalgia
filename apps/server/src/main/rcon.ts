// The remote console of id Tech 3 (rcon), as a server's console: each command is one UDP packet to the game's own port
// on loopback, and what it prints comes back in packets instead of on the server's output.
//
// The server takes packets in the order they came, but reads none before its first map runs, and none while it loads a
// map: then players' packets can fill its queue, and a command is lost. Sending a command again is right only when it
// was lost, as a second `map`, `say` or kick does harm. So commands go one at a time, each from a socket of its own, and
// there are two signs that the server has one: any answer to that socket (it always sends one, if an empty one), and the
// line it prints on its output for each command, with the socket's port. With neither, a harmless question follows
// (`getinfo`): once that is answered, the server has read everything sent before it, so the command never arrived.
// The server limits how fast such packets may come only when its `sv_protect` is set, so a game leaves that 0.
import dgram from 'node:dgram'
import type { ConsoleLink } from './console.ts'

const HEADER = Buffer.alloc(4, 255)
const ANSWER = 'print\n'
/** What the server says when it did not carry a command out: its password is another one, or it has none. */
const REFUSALS: readonly string[] = ['Bad rconpassword\n', 'No rconpassword set on the server\n']
/** The line the server prints on its output for each command it takes: from whom, and the command's first word. */
const RECEIPT = /^Rcon from 127\.0\.0\.1:(\d+): /
/** The server reads this many bytes of a packet's line, and drops the rest. */
const LINE_LENGTH = 1023
/**
 * The most text the server puts in one packet. Something longer that it prints at once is cut there, and loses its line
 * break as well.
 */
const PACKET_LENGTH = 239
/** How often a command is sent before it is given up, when the server is there but does not take it. */
const TRIES = 5
/** The sockets kept for what the last commands still print. The map a command loads takes its time. */
const SOCKETS = 8

export type RconOptions = {
  /** The UDP port of the game. */
  port: number
  password: string
  /** One line that a command printed. */
  line(text: string): void
  /** Something went wrong. It says which command, and never the password. */
  report(message: string): void
}

/** Refuses a password the server would read only a part of, or one that could be guessed over the network. */
export function checkRconPassword(password: string): void {
  if (!/^[\w-]{20,100}$/.test(password)) throw Error("The server's console needs a long password of plain letters.")
}

/** A socket for one question: whatever comes to it is that question's answer. `ended` is called as it closes. */
type Question = {
  ask(text: string): void
  /** Where it asks from, once it is known. */
  port?: number
  close(): void
}

function question(port: number, answered: (packet: Buffer) => void, ended?: () => void): Question {
  const socket = dgram.createSocket('udp4')
  let open = true
  // A server that does not listen turns the packet away, on some systems with an error. Who asked sees no answer.
  socket.on('error', () => {})
  socket.on('message', packet => {
    if (open && packet.subarray(0, HEADER.length).equals(HEADER)) answered(packet.subarray(HEADER.length))
  })
  const connected = new Promise<void>(resolve => {
    socket.once('connect', () => {
      if (open) self.port = socket.address().port
      resolve()
    })
    socket.connect(port, '127.0.0.1')
  })
  const self: Question = {
    ask(text) {
      void connected.then(() => {
        if (open) socket.send(Buffer.concat([HEADER, Buffer.from(text)]))
      })
    },
    close() {
      if (!open) return
      open = false
      socket.close()
      ended?.()
    }
  }
  return self
}

/** An answer's text. The server turns Latin-1, which players' names can be in, into UTF-8 only on its own output. */
function decode(bytes: Buffer): string {
  const text = bytes.toString('utf8')
  return text.includes('\uFFFD') ? bytes.toString('latin1') : text
}

/** Makes lines of an answer's packets. One that ends within a line waits for the next, but no longer than `quiet`. */
export function answerLines(line: (text: string) => void, quiet: number): { add(packet: Buffer): void; end(): void } {
  let partial = ''
  let timer: NodeJS.Timeout | undefined
  const end = () => {
    clearTimeout(timer)
    const rest = partial
    partial = ''
    if (rest) line(rest)
  }
  return {
    add(packet) {
      clearTimeout(timer)
      const lines = (partial + decode(packet)).split(/\r?\n/)
      partial = lines.pop() ?? ''
      for (const text of lines) line(text)
      if (packet.length >= PACKET_LENGTH) end()
      else if (partial) timer = setTimeout(end, quiet)
    },
    end
  }
}

/** A command as an error names it: `set g_password`, without the value. */
const named = (command: string): string => command.split(' ', 2).join(' ')

/**
 * Commands for the server on this port. `wait` is how long the server gets to take a command before it is asked whether
 * it is there. A last command given to `close` goes at once, after those that still wait, and again and again until the
 * link is closed without one: it has to be one that may arrive twice, as `quit`.
 */
export function rconLink({ port, password, line, report }: RconOptions, wait = 500): ConsoleLink {
  const waiting: string[] = []
  /** The questions whose answers are still read, the newest last. */
  const asked: Question[] = []
  /** The command on its way, until the server has it. */
  let sent: { command: string; question: Question; tries: number } | undefined
  let probe: Question | undefined
  let timer: NodeJS.Timeout | undefined
  let closing = false
  /** The last answer was that the password is another one. The host is told once. */
  let refused = false

  const ask = (from: Question, command: string) => from.ask(`rcon ${password} ${command}`)

  /** Sends commands from a socket of their own, and shows what they print. */
  function post(commands: string[]): Question {
    const lines = answerLines(line, wait)
    const from = question(
      port,
      packet => {
        if (packet.toString('latin1', 0, ANSWER.length) !== ANSWER) return
        const text = packet.subarray(ANSWER.length)
        const turnedAway = REFUSALS.includes(text.toString('latin1'))
        if (turnedAway && !refused)
          report('The server takes no commands: its console has another password. Restart it.')
        refused = turnedAway
        taken(from)
        if (!turnedAway) lines.add(text)
      },
      lines.end
    )
    asked.push(from)
    if (asked.length > SOCKETS) asked.shift()?.close()
    for (const command of commands) ask(from, command)
    return from
  }

  function settle(): void {
    clearTimeout(timer)
    probe?.close()
    probe = undefined
    sent = undefined
  }

  function next(): void {
    const command = sent ? undefined : waiting.shift()
    if (command !== undefined) transmit(command, 1)
  }

  function transmit(command: string, tries: number): void {
    sent = { command, tries, question: post([command]) }
    timer = setTimeout(doubt, wait)
  }

  /** The server has read the command sent from here. */
  function taken(from: Question): void {
    if (sent?.question !== from) return
    settle()
    next()
  }

  /** Nothing was heard of the command. The server is asked, as often as it takes, for it may be loading a map. */
  function doubt(): void {
    probe ??= question(port, () => {
      clearTimeout(timer)
      // A sign that came just before may still wait to be read here.
      timer = setTimeout(lost, wait / 5)
    })
    probe.ask('getinfo')
    timer = setTimeout(doubt, wait)
  }

  /** The command never ran. */
  function lost(): void {
    if (!sent) return
    const { command, tries } = sent
    settle()
    if (tries < TRIES) return transmit(command, tries + 1)
    report(`The server did not take the command ${named(command)}.`)
    next()
  }

  return {
    send(command) {
      if (closing) return
      const length = Buffer.byteLength(`rcon ${password} ${command}`)
      if (length > LINE_LENGTH) return report(`The command ${named(command)} is too long for the server.`)
      waiting.push(command)
      next()
    },
    close(last) {
      settle()
      closing = true
      if (last === undefined) {
        waiting.length = 0
        for (const each of asked.splice(0)) each.close()
        return
      }
      const from = post([...waiting.splice(0), last])
      const again = () => {
        ask(from, last)
        timer = setTimeout(again, wait / 2)
      }
      timer = setTimeout(again, wait / 2)
    },
    own(text) {
      const from = Number(RECEIPT.exec(text)?.[1])
      const found = asked.find(each => each.port === from)
      if (found) taken(found)
      return !!found
    }
  }
}
