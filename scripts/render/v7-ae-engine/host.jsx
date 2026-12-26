(function(job){
  if(app.project && (app.project.file || app.project.numItems)) return;
  app.beginSuppressDialogs();
  function run(){
    /* PROGRAM */
  }
  var result;
  try {

    result = run();
  } catch(e) {
    result = "ERROR line "+e.line+": "+e.toString();
  }
  // Save metadata via AE's project serializer. No File.write or preference changes.
  var raw=encodeURIComponent(result).replace(/M/g,"%4D");
  for(var i=0;i<raw.length;i+=1800){
    app.project.items.addFolder("Manifest").comment="MFSTART"+i+"_"+raw.slice(i,i+1800)+"MFEND";
  }
  app.project.save(new File(job.receipt));
  app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
  app.endSuppressDialogs(false);
})(/* JOB */);
