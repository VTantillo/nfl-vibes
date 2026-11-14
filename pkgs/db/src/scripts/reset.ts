import { db } from '../db/client'

import { dbRefDivision, dbRefTeam } from '../db/schema'

function main() {
  console.log('Resetting the DB')
  try {
    db.transaction((tx) => {
      tx.delete(dbRefDivision).run()
      tx.delete(dbRefTeam).run()
    })

    console.log('DB has been reset')
    process.exit(0)
  } catch (e) {
    console.error('Resetting db failed', e)
    process.exit(1)
  }
}

main()
