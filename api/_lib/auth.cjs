'use strict';
const {createClient}=require('@supabase/supabase-js');
const {authorizedToken}=require('./security.cjs');
function configured(){return Boolean(process.env.SUPABASE_URL&&process.env.SUPABASE_ANON_KEY&&process.env.SUPABASE_SERVICE_ROLE_KEY)}
async function authenticate(req){
if(!configured())return {error:'Backend not configured',status:503};
const token=authorizedToken(req);if(!token)return {error:'Sign in required',status:401};
const authClient=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const {data,error}=await authClient.auth.getUser(token);
if(error||!data?.user?.id)return {error:'Invalid or expired login',status:401};
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
return {user:data.user,db};
}
module.exports={configured,authenticate};
