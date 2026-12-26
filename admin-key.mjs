import {randomBytes,createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';

const destination=process.argv[2];
if(!destination)throw Error('请指定仓库之外的密钥保存路径');
const key=randomBytes(32).toString('base64url');
writeFileSync(destination,key+'\n',{mode:0o600,flag:'wx'});
const digest=createHash('sha256').update(key).digest('hex');
console.log('ADMIN_TOKEN_SHA256='+digest);
