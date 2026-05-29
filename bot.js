const express = require('express')
const mineflayer = require('mineflayer')

const app = express()

app.use(express.json())

// ALL BOTS
const bots = {}

// HOME
app.get('/', (req, res) => {
  res.send('Minecraft Multi Bot API Running!')
})

// STATUS
app.get('/status', (req, res) => {

  const botList = Object.keys(bots).map(name => ({
    username: name,
    status: bots[name].status,
    logs: bots[name].logs.slice(-10)
  }))

  res.json({
    onlineBots: botList.length,
    bots: botList
  })

})

// START BOT
app.post('/start-bot', (req, res) => {

  const {
    host,
    port,
    username,
    password
  } = req.body

  if (!host || !username) {
    return res.json({
      success: false,
      message: 'Host and username required'
    })
  }

  if (bots[username]) {
    return res.json({
      success: false,
      message: 'Bot already running'
    })
  }

  createBot(host, port, username, password)

  res.json({
    success: true,
    message: `${username} starting`
  })

})

// DELETE BOT
app.post('/delete-bot', (req, res) => {

  const { username } = req.body

  if (!bots[username]) {
    return res.json({
      success: false,
      message: 'Bot not found'
    })
  }

  bots[username].deleted = true

  try {
    bots[username].bot.quit()
  } catch (e) {}

  delete bots[username]

  res.json({
    success: true,
    message: `${username} deleted`
  })

})

// SEND CHAT
app.post('/send-chat', (req, res) => {

  const {
    username,
    message
  } = req.body

  if (!bots[username]) {
    return res.json({
      success: false,
      message: 'Bot offline'
    })
  }

  bots[username].bot.chat(message)

  addLog(username, `CHAT: ${message}`)

  res.json({
    success: true,
    message: 'Message sent'
  })

})

// GET CONSOLE LOGS
app.get('/logs/:username', (req, res) => {

  const username = req.params.username

  if (!bots[username]) {
    return res.json({
      success: false,
      message: 'Bot not found'
    })
  }

  res.json({
    success: true,
    logs: bots[username].logs
  })

})

// ADD LOG
function addLog(username, text) {

  if (!bots[username]) return

  const time = new Date().toLocaleTimeString()

  bots[username].logs.push(`[${time}] ${text}`)

  // MAX 100 LOGS
  if (bots[username].logs.length > 100) {
    bots[username].logs.shift()
  }

  console.log(`[${username}] ${text}`)
}

// CREATE BOT
function createBot(host, port, username, password) {

  const bot = mineflayer.createBot({
    host: host,
    port: parseInt(port) || 25565,
    username: username,
    version: false
  })

  bots[username] = {
    bot,
    host,
    port,
    password,
    status: 'connecting',
    logs: [],
    registered: false,
    deleted: false
  }

  addLog(username, 'Connecting to server...')

  // LOGIN
  bot.on('login', () => {

    bots[username].status = 'online'

    addLog(username, 'Joined server')

  })

  // SPAWN
  bot.on('spawn', () => {

    addLog(username, 'Spawned')

    // REGISTER ONLY FIRST TIME
    setTimeout(() => {

      if (password) {

        if (!bots[username].registered) {

          bot.chat(`/register ${password} ${password}`)

          bots[username].registered = true

          addLog(username, 'Register command sent')

        }

        setTimeout(() => {

          bot.chat(`/login ${password}`)

          addLog(username, 'Login command sent')

        }, 3000)

      }

    }, 5000)

    // ANTI AFK
    setInterval(() => {

      if (!bots[username]) return

      const actions = ['forward', 'back', 'left', 'right']

      const randomAction =
        actions[Math.floor(Math.random() * actions.length)]

      bot.setControlState(randomAction, true)

      if (Math.random() > 0.5) {
        bot.setControlState('jump', true)
      }

      addLog(username, `Moving ${randomAction}`)

      setTimeout(() => {

        if (!bots[username]) return

        bot.setControlState(randomAction, false)
        bot.setControlState('jump', false)

      }, 1000)

    }, 5000)

  })

  // KICK
  bot.on('kicked', (reason) => {

    bots[username].status = 'kicked'

    addLog(username, `Kicked: ${JSON.stringify(reason)}`)

  })

  // END
  bot.on('end', () => {

    if (!bots[username]) return

    bots[username].status = 'reconnecting'

    addLog(username, 'Disconnected! Reconnecting in 10 sec...')

    setTimeout(() => {

      if (!bots[username]) return

      createBot(
        bots[username].host,
        bots[username].port,
        username,
        bots[username].password
      )

    }, 10000)

  })

  // ERROR
  bot.on('error', (err) => {

    if (!bots[username]) return

    bots[username].status = 'error'

    addLog(username, `Error: ${err.message}`)

  })

}

// RENDER PORT
app.listen(process.env.PORT || 3000, () => {
  console.log('Multi Bot API Running!')
})