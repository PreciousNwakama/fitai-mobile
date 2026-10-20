export function commentDeletionIds(rows: readonly {id:string;parentCommentId?:string}[], root:string): Set<string> {
  const ids=new Set([root]);
  let changed=true;
  while(changed){changed=false;for(const row of rows)if(row.parentCommentId&&ids.has(row.parentCommentId)&&!ids.has(row.id)){ids.add(row.id);changed=true;}}
  return ids;
}
