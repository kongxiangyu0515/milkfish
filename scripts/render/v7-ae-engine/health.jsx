var names = [];
for (var i = 0; i < app.effects.length; i++) names.push(app.effects[i].matchName);
return app.version + "\n" + names.join("\n");
