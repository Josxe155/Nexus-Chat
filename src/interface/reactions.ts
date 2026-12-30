import {searchKey} from '../features/phoneInboxModel';

const reactions=[
 ['amor','Amor','te quiero corazón enamorado'],
 ['risa','Risa','jaja alegría feliz gracioso'],
 ['sorpresa','Sorpresa','qué wow asombro'],
 ['triste','Triste','llorar lágrimas tristeza'],
 ['fiesta','Fiesta','celebrar gafas genial bien'],
 ['sueno','Sueño','dormir cansado buenas noches'],
];

export function findReactions(query:string) {
 const term=searchKey(query.trim());
 return reactions.filter(words=>searchKey(words.join(' ')).includes(term));
}
