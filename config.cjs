'use strict'
const path=require('node:path'),os=require('node:os')
const port=Number(process.env.TUNTUN_PORT||8612)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('TUNTUN_PORT must be an integer from 1024 to 65535')
const root=path.resolve(process.env.TUNTUN_DATA||path.join(process.env.LOCALAPPDATA||os.homedir(),'Tuntun12'))
module.exports={host:'127.0.0.1',port,root,release:9}
