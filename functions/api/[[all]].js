import {handle} from '../../../worker/handler.js'
export const onRequest = async ({request, env}) => handle(new Request(request.url,{method:request.method,headers:request.headers,body:request.body,redirect:'manual'}), env)
