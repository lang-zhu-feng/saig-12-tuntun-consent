'use strict'
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite')
const {root}=require('./config.cjs')
fs.mkdirSync(root,{recursive:true})
const db=new DatabaseSync(path.join(root,'orders.sqlite')),json=JSON.stringify
const run=(q,...a)=>db.prepare(q).run(...a),one=(q,...a)=>db.prepare(q).get(...a),rows=(q,...a)=>db.prepare(q).all(...a)
db.exec('pragma busy_timeout=5000;pragma journal_mode=WAL;create table if not exists sessions(hash text primary key,who int,until int);create table if not exists receipts(mid text primary key,who int,digest text,result text);create table if not exists audit(seq integer primary key,at int,who int,op text,mid text);pragma user_version=1')
function tables(names){for(let t of names.split(' '))db.exec('create table if not exists '+t+'(k text primary key,body text not null)')}
const all=t=>rows('select body from '+t+' order by rowid desc').map(r=>JSON.parse(r.body))
const get=(t,id)=>JSON.parse(one('select body from '+t+' where k=?',String(id))?.body||'null')
const put=(t,id,v)=>{run('insert into '+t+' values(?,?) on conflict(k) do update set body=excluded.body',String(id),json(v));return v}
db.exec(`create table if not exists accounts(who integer primary key, verifier text not null);
create table if not exists members(who integer primary key,login text unique,salt text,verifier text,parent integer);
create table if not exists access8(hash text primary key,who integer,until integer);
create table if not exists invitations(owner integer primary key,digest text unique,until integer)`)
function transact(fn){db.exec('begin immediate');try{let result=fn();db.exec('commit');return result}catch(e){db.exec('rollback');throw e}}
module.exports={run,one,rows,tables,all,get,put,transact}
