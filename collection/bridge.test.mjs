import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const origins=['https://drteddy0304.github.io','https://hikari-wa-meguru.pages.dev'];
const nonce='a'.repeat(64),channel='hikari-materials-v1';
function setup(value=nonce){
 const messages=[],calls=[];let receive;
 const top={postMessage:(data,origin)=>messages.push({data,origin})};
 const run={withSuccessHandler(success){return {withFailureHandler(failure){const call=name=>payload=>calls.push({name,payload,success,failure});return {publicConfig:call('config'),submitPublic:call('submit'),testDropboxSave:call('owner-test')};}};}};
 const source=readFileSync(new URL('./Bridge.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0].replace('<?!= JSON.stringify(nonce) ?>',JSON.stringify(value));
 vm.runInNewContext(source,{window:{top,addEventListener:(_,fn)=>receive=fn},google:{script:{run}}});
 return {messages,calls,send:(origin,type='config',overrides={})=>receive({origin,source:top,data:{nonce:value,channel,type,payload:{id:'synthetic'}},...overrides})};
}
test('ready targets only the two explicit trusted origins',()=>{const s=setup();assert.deepEqual(s.messages.map(m=>m.origin),origins);assert.ok(s.messages.every(m=>m.data.type==='ready'&&m.data.nonce===nonce));});
for(const origin of origins)for(const type of ['config','submit','owner-test'])test(`${origin} ${type} success and failure return to requester`,()=>{const s=setup();s.send(origin,type);assert.equal(s.calls.length,1);assert.equal(s.calls[0].name,type);s.calls[0].success({ok:true});assert.equal(s.messages.at(-1).origin,origin);assert.equal(s.messages.at(-1).data.type,type==='config'?'config':'receipt');s.calls[0].failure({message:'test error'});assert.equal(s.messages.at(-1).origin,origin);assert.equal(s.messages.at(-1).data.type,'error');});
test('reject untrusted origins, other windows, wrong nonce/channel and empty nonce',()=>{const s=setup();for(const origin of ['https://evil.example','https://hikari-wa-meguru.pages.dev.evil.example','http://hikari-wa-meguru.pages.dev','null'])s.send(origin);s.send(origins[0],'config',{source:{}});s.send(origins[0],'config',{data:{nonce:'wrong',channel,type:'config'}});s.send(origins[0],'config',{data:{nonce,channel:'wrong',type:'config'}});assert.equal(s.calls.length,0);const empty=setup('');empty.send(origins[0]);assert.equal(empty.calls.length,0);assert.equal(empty.messages.length,0);});
test('async responses keep their original destination',()=>{const s=setup();s.send(origins[0]);s.send(origins[1]);s.calls[1].success({});s.calls[0].success({});assert.deepEqual(s.messages.slice(-2).map(m=>m.origin),[origins[1],origins[0]]);});
