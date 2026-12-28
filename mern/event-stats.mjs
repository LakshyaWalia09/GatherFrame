export async function eventStats(albums,{photos,feedback,visitors}) {
  if (!albums.length) return [];
  const event = { $in:albums.map(album=>album._id) };
  const conditional = clause=>({$sum:{$cond:[clause,1,0]}});
  const [processing,flags,visits] = await Promise.all([
    photos.aggregate([
      {$match:{event}},
      {$group:{
        _id:'$event',total:{$sum:1},
        indexed:conditional({$eq:['$state','ready']}),
        noFaces:conditional({$eq:['$state','empty']}),
        queued:conditional({$eq:['$state','queued']}),
        processing:conditional({$eq:['$state','working']}),
        failed:conditional({$eq:['$state','failed']}),
        approved:conditional({$eq:['$shared',true]}),
        held:conditional({$eq:['$shared',false]}),
      }},
    ]).toArray(),
    feedback.aggregate([
      {$match:{event,answer:'no'}},
      {$group:{_id:{event:'$event',photo:'$photo'},reports:{$sum:1}}},
      {$group:{_id:'$_id.event',flaggedPhotos:{$sum:1},flags:{$sum:'$reports'}}},
    ]).toArray(),
    visitors.aggregate([{$match:{event}},{$group:{_id:'$event',visitors:{$sum:1}}}]).toArray(),
  ]);
  const byEvent = rows=>new Map(rows.map(({_id,...counts})=>[String(_id),counts]));
  const photoCounts = byEvent(processing);
  const flagCounts = byEvent(flags);
  const visitCounts = byEvent(visits);
  return albums.map(({activity,...album})=>{
    const key = String(album._id);
    return {...album,stats:{
      photos:photoCounts.get(key) || {},
      feedback:flagCounts.get(key) || {},
      visitors:visitCounts.get(key)?.visitors || 0,
      downloads:activity || {},
    }};
  });
}
