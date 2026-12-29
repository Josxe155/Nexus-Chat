import PhoneChannelDetails,{type ChannelDetailView} from './PhoneChannelDetails';
import {usePhoneExpressions} from './PhoneExpressionSheet';
import type {Chat,UserProfile} from '../types';
import './nexus-channel-details.css';

export default function ChannelDetails({chat,user,users=[],onClose,onLeave,onSearch,initialView='info'}:{chat:Chat;user:UserProfile;users?:UserProfile[];onClose:()=>void;onReport:()=>void;onLeave:()=>void;onSearch?:()=>void;initialView?:ChannelDetailView}){
 const phone=usePhoneExpressions();
 return <PhoneChannelDetails key={chat.id+':'+initialView} desktop={!phone} initialView={initialView} chat={chat} user={user} users={users} onClose={onClose} onLeave={onLeave} onSearch={onSearch||onClose}/>;
}
