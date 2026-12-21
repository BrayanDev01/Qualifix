const Report = Parse.Object.extend("reports");
const Vessel = Parse.Object.extend("Vessels");
const ExcelJS = require("exceljs");
const MAX_ID = 99999;
const MIN_ID = 10000;


Parse.Cloud.define("createReport", async (request) =>{
  const report = new Report();
  
  report.set("typeOperation", request.params.typeOperation);
  report.set("startOperation", request.params.startOperation);
  report.set("endOperation", request.params.endOperation);
  report.set("local", request.params.local);
  report.set("vessel", request.params.vessel)
  report.set("port", request.params.port);
  report.set("observation", request.params.observation)
  
  const savedReport = await report.save(null)
  return savedReport
})

Parse.Cloud.define("reportsVessel", async (request) =>{
  
  const query = new Parse.Query("reports");

  const vesselQuery = new Parse.Query(Vessel);
  const vessel = await vesselQuery.get(request.params.vesselId);

  
  query.equalTo("vessel", vessel);

  try {
    const results = await query.find();
    return results;
  } catch (error) {
    throw new Error("Erro na consulta: " + error.message);
  }
  
})

Parse.Cloud.beforeSave('Charge', async (req) => {
    if (!req.object.isNew()) {
      // don't assign id for existing objects
      return;
    }
  
    // generate a unique numerical id
    let uniqueId;
    let objectWithSameId;
    do {
      uniqueId = Math.floor(Math.random() * (MAX_ID - MIN_ID)) + MIN_ID;
      const query = new Parse.Query('Charge');
      query.equalTo('numericId', uniqueId);
      objectWithSameId = await query.first({ useMasterKey: true });
   } while (objectWithSameId);
  
    req.object.set('numericId', uniqueId);
});

Parse.Cloud.beforeSave('Trips', async (req) => {
    if (!req.object.isNew()) {
      // don't assign id for existing objects
      return;
    }
  
    // generate a unique numerical id
    let uniqueId;
    let objectWithSameId;
    do {
      uniqueId = Math.floor(Math.random() * (MAX_ID - MIN_ID)) + MIN_ID;
      const query = new Parse.Query('Trips');
      query.equalTo('numericId', uniqueId);
      objectWithSameId = await query.first({ useMasterKey: true });
   } while (objectWithSameId);
  
    req.object.set('numericId', uniqueId);
});

Parse.Cloud.define('listEmployees', async (request) => {
  const query = new Parse.Query('employees');
  query.select('name');
  const results = await query.find({ useMasterKey: true });
  return results.map(result => ({ name: result.get('name'), objectId: result.id }));
});

Parse.Cloud.define('getEmployeesByDepartmentV2', async ({ params: { department } }) => {
  const Employees = Parse.Object.extend('employees');
  const query1 = new Parse.Query(Employees);
    query1.equalTo('department', department);
  const query2 = new Parse.Query(Employees);
    query2.equalTo('outsourced', true);
  const mainQuery = Parse.Query.or(query1, query2);
  return await mainQuery.find({ useMasterKey: true }).then(results => results.map(result => result.toJSON()));
});

Parse.Cloud.define('employeesMovement', async ({ params: { department } }) => {
  const Concierge = Parse.Object.extend('concierge');
  const query = new Parse.Query(Concierge);
  query.equalTo('department', department);
  query.include('colaborator');  

  let today = new Date();
    today.setHours(0, 0, 0, 0);
  let tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
  
  query.greaterThanOrEqualTo('createdAt', today);
  query.lessThan('createdAt', tomorrow); 
  
  return await query.find({ useMasterKey: true }).then(results => results.map(result => result.toJSON()));
});

Parse.Cloud.define('resetReleased', async () => {
  const query = new Parse.Query('employees');
  query.equalTo('released', true);
  const results = await query.find({ useMasterKey: true });

  results.forEach(result => {
    result.set('released', false);
  });

  return await Parse.Object.saveAll(results, { useMasterKey: true });
});

Parse.Cloud.job('resetReleasedJob', async (request) => {
  return await Parse.Cloud.run('resetReleased');
});

Parse.Cloud.beforeSave('Anomalies', async (req) => {
    if (!req.object.isNew()) {
      // don't assign id for existing objects
      return;
    }
  
    // generate a unique numerical id
    let uniqueId;
    let objectWithSameId;
    do {
      uniqueId = Math.floor(Math.random() * (MAX_ID - MIN_ID)) + MIN_ID;
      const query = new Parse.Query('Anomalies');
      query.equalTo('numericId', uniqueId);
      objectWithSameId = await query.first({ useMasterKey: true });
   } while (objectWithSameId);
  
    req.object.set('numericId', uniqueId);
});

// Parse.Cloud.afterSave('Anomalies', async ({ object }) => {
//   const nodemailer = require('nodemailer');

//   const contentInfo = JSON.stringify(object);
//   const contentMail = JSON.parse(contentInfo);
//   const dateAnomalie = new Date(contentMail.date).toLocaleString("pt-BR");
  
//   const transporter = nodemailer.createTransport({
//     host: "smtp-mail.outlook.com",
//     port: 587,
//     secure: false, // Use `true` for port 465, `false` for all other ports
//     tls: {
//       ciphers:'SSLv3'
//     },
//     auth: {
//       user: "notification.ti@3nf.com.br",
//       pass: "notifica@office365",
//     },
//   });

//   const mailOptions = {
//     from: 'Sistema de Anomalias <notification.ti@3nf.com.br>',
//     to: 'qualidade@3nf.com.br',
//     cc:[contentMail.emailResp, 'dev01@3nf.com.br'],
//     // to: 'thomas_brayan10@hotmail.com',
//     subject: `Nova anomalia criada - Código: ${contentMail.numericId}`,
//     html: `
//       <!doctype html>
//         <html ⚡4email>
//         <head>
//             <meta charset="utf-8">
//             <script async src="https://cdn.ampproject.org/v0.js"></script>
//             <style amp-custom>
//                 body {
//                     font-family: Arial, sans-serif;
//                     line-height: 1.6;
//                     margin: 0;
//                     padding: 0;
//                     display: flex;
//                     justify-content: center;
//                     align-items: center;
//                     height: 100vh;
//                 }
//                 .container {
//                     padding: 20px;
//                     border: 1px solid #ddd;
//                     border-radius: 5px;
//                     width: 21cm;
//                     height: 29.7cm;
//                     box-sizing: border-box;
//                 }
//                 .field {
//                     margin-bottom: 15px;
//                 }
//                 .field-label {
//                     font-weight: bold;
//                 }
//                 .header {
//                     text-align: center;
//                     margin-bottom: 20px;
//                 }
//             </style>
//         </head>
//         <body>
//             <div class="container">
//                 <div class="header">
//                     <h1>Relatório de Anomalia</h1>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Resumo da Anomalia:</div>
//                     <div id="resumeAnomalie">${contentMail.resumeAnomalie}</div>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Data do ocorrido:</div>
//                     <div id="occurrenceDate">${dateAnomalie}</div>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Departamento Responsável:</div>
//                     <div id="responsibleDepartment">${contentMail.departmentResp}</div>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Tipo de Anomalia:</div>
//                     <div id="anomalyType">${contentMail.typeAnomalie}</div>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Base:</div>
//                     <div id="base">${contentMail.base}</div>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Local:</div>
//                     <div id="location">${contentMail.place}</div>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Tipo de Equipamento:</div>
//                     <div id="equipmentType">${contentMail.equipament}</div>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Nome do Equipamento:</div>
//                     <div id="equipmentName">${contentMail.nameEquipament}</div>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Impacto:</div>
//                     <div id="impact">${contentMail.impact}</div>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Motivo da Anomalia:</div>
//                     <div id="anomalyReason">${contentMail.reasonAnomalie}</div>
//                 </div>
//                 <div class="field">
//                     <div class="field-label">Envolvidos:</div>
//                     <div id="involved">${contentMail.envolvedInAnomalie}</div>
//                 </div>
//             </div>
//         </body>
//         </html>
 
 
//     `
    
//   };

//   transporter.sendMail(mailOptions, function(error, info){
//     if (error) {
//       console.log(error);
//       console.log(contentInfo)      
//     } else {
//       console.log('Email sent: ' + info.response);
//       console.log(contentInfo)      
//     }
//   });
// });

Parse.Cloud.define('locationsToday', async () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0); // meia-noite de hoje
  const end = new Date(start.getTime());
  end.setDate(start.getDate() + 1); // meia-noite do próximo dia

  const query = new Parse.Query('Vessels');
  query.greaterThanOrEqualTo('updatedAt', start); //updatedAt deve ser maior ou igual a meia-noite de hoje
  query.lessThan('updatedAt', end); //updatedAt deve ser menor que meia-noite do próximo dia
  const results = await query.find({ useMasterKey: true });

  return results;
});

Parse.Cloud.define('getAnomaliesStatusCounts', async () => {
  const statuses = ['Fechado', 'Ainda não analisado', 'Em análise', 'Análise de eficácia'];
  let statusArray = [];
  let countArray = [];
  
  const types = ['Ambiental', 'Atendimento de Legal', 'Controle de pragas', 'Equipamento', 'Infraestrutura', 'Operacional', 'Processo', 'Programação', 'Segurança', 'Terceiros', '5S'];
  let typeArray = [];
  let countTypesArray = [];

  const bases = ['Itacoatiara', 'Itaituba', 'Manaus', 'Peru', 'Porto Velho', 'Santarém', 'Viagem'];
  let baseArray = [];
  let countBasesArray = [];  

  const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']; 
  
  

  for (let status of statuses) {
    const query = new Parse.Query('Anomalies');
    query.equalTo('status', status);
    const count = await query.count({ useMasterKey: true });
    statusArray.push(status);
    countArray.push(count);
  }

  for (let type of types) {
    const query = new Parse.Query('Anomalies');
    query.equalTo('typeAnomalie', type);
    const count = await query.count({ useMasterKey: true });
    
    typeArray.push(type);
    countTypesArray.push(count);
  }

  for (let base of bases) {
    const query = new Parse.Query('Anomalies');
    query.equalTo('base', base);
    const count = await query.count({ useMasterKey: true });
    
    baseArray.push(base);
    countBasesArray.push(count);
  }

  const anomaliesQuery = new Parse.Query('Anomalies');
  anomaliesQuery.exists('date');
  const anomalies = await anomaliesQuery.find({ useMasterKey: true });

  let counts = {};

  for (let anomaly of anomalies) {
    let date = anomaly.get('date');
    let dating = new Date(date)    
    let year = dating.getFullYear();
    let month = months[dating.getMonth()];
    let key = `${month}`;

    if (counts[key]) {
      counts[key] += 1;
    } else {
      counts[key] = 1;
    }
  }

  let entries = Object.entries(counts).map(entry => ({
    monthYear: entry[0], 
    count: entry[1], 
    date: new Date(`${entry[0].split(' ')[1]}-${months.indexOf(entry[0].split(' ')[0])+1}-01`)
  }));

  entries.sort((a, b) => a.date - b.date);

  let monthArray = entries.map(entry => entry.monthYear);
  let countMonthArray = entries.map(entry => entry.count);  

  return { statusArray, countArray, typeArray, countTypesArray, baseArray, countBasesArray, monthArray, countMonthArray };
});

Parse.Cloud.define('getAnomalieCountsByMonth', async () => {
  const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  const anomaliesQuery = new Parse.Query('Anomalies');
  anomaliesQuery.exists('date');
  const anomalies = await anomaliesQuery.find({ useMasterKey: true });

  let counts = {};

  for (let anomaly of anomalies) {
    let date = anomaly.get('date');
    let dating = new Date(date)    
    let year = dating.getFullYear();
    let month = months[dating.getMonth()];
    let key = `${month}`;

    if (counts[key]) {
      counts[key] += 1;
    } else {
      counts[key] = 1;
    }
  }

  let entries = Object.entries(counts).map(entry => ({
    monthYear: entry[0], 
    count: entry[1], 
    date: new Date(`${entry[0].split(' ')[1]}-${months.indexOf(entry[0].split(' ')[0])+1}-01`)
  }));

  entries.sort((a, b) => a.date - b.date);

  let monthArray = entries.map(entry => entry.monthYear);
  let countArray = entries.map(entry => entry.count);

  return { monthArray, countArray };
});

Parse.Cloud.define("healthCheck", async (request) => {
  console.log('Deu Certo')  
  return { status: 200, message: "Server is running" };
});

Parse.Cloud.define('getAnomaliesForSector', async (request) => {
  const sector = request.params.sector;

  const anomaliesQuery = new Parse.Query('Anomalies');
  anomaliesQuery.equalTo('departmentResp', sector);  // assuming 'sector' is the field name in 'Anomalies' class
  anomaliesQuery.equalTo('status', 'Em análise');
  
  const anomalies = await anomaliesQuery.find({ useMasterKey: true });

  return anomalies;
});

Parse.Cloud.beforeSave('comprasAnomalies', async (req) => {
    if (!req.object.isNew()) {
      // don't assign id for existing objects
      return;
    }
  
    // generate a unique numerical id
    let uniqueId;
    let objectWithSameId;
    do {
      uniqueId = Math.floor(Math.random() * (MAX_ID - MIN_ID)) + MIN_ID;
      const query = new Parse.Query('comprasAnomalies');
      query.equalTo('numericId', uniqueId);
      objectWithSameId = await query.first({ useMasterKey: true });
   } while (objectWithSameId);
  
    req.object.set('numericId', uniqueId);
});

Parse.Cloud.define('comprasAnomaliesGraphs', async () => {
  const ComprasAnomalies = Parse.Object.extend('comprasAnomalies');
  const query = new Parse.Query(ComprasAnomalies);

  const anomalies = await query.find({ useMasterKey: true });
  const count = await query.count({ useMasterKey: true });

  let typesAnomalies = [];
  let countAnomalieTypes = [];
  let departNames = [];
  let countDepartResp = [];
  const statuses = ['Em análise', 'Solucionado', 'Ainda não analisado'];
  let counts = {};

  for (let anomaly of anomalies) {
    let typeAnomalie = anomaly.get('typeAnomalie');
    let indexType = typesAnomalies.indexOf(typeAnomalie);

    if (indexType >= 0) {
      countAnomalieTypes[indexType]++;
    }
    else {
      typesAnomalies.push(typeAnomalie);
      countAnomalieTypes.push(1);
    }

    let departResp = anomaly.get('departResp'); // Now we're treating departResp as a simple JavaScript object
    if(departResp && departResp.name) { // Here we check if departResp exists and it has a property 'name'
      let departName = departResp.name; // We access the properties directly
      let indexDepart = departNames.indexOf(departName);

      if (indexDepart >= 0) {
        countDepartResp[indexDepart]++;
      }
      else {
        departNames.push(departName);
        countDepartResp.push(1);
      }
    }
  }

  for (let status of statuses){
    query.equalTo('status', status);

    const counter = await query.count({ useMasterKey: true });
    counts[status] = counter;
  }

  return { typesAnomalies, countAnomalieTypes, departNames, countDepartResp, count, counts };
});

Parse.Cloud.job('checkAnomaliesAndUpdate', async () => {
  const Anomalies = Parse.Object.extend('Anomalies');
  const query = new Parse.Query(Anomalies);
  const criticalityAnomalies = ['Prioridade Baixa', 'Prioridade Media', 'Prioridade Alta'];
  
  // Set constraints on the query
  query.containedIn('criticalityAnomalie', criticalityAnomalies);
  query.notContainedIn('status', ['Fechado', 'Solucionado']);
  
  // Get all anomalies that match the defined constraints
  const anomalies = await query.find({ useMasterKey: true });

  for (let anomaly of anomalies) {

    // If criticalityAnomalie is null or undefined, skip this iteration
    if (!criticality) {
      continue;
    }
    
    // Calculate the difference in days between the current date and the createdAt date
    let createdAt = anomaly.createdAt;
    let differenceInTime = Date.now() - createdAt.getTime();
    let differenceInDays = differenceInTime / (1000 * 3600 * 24);
    
    let criticality = anomaly.get('criticalityAnomalie');
    let requiredDaysForAction;

    if (criticality === 'Prioridade Baixa') {
      requiredDaysForAction = 30;
    } else if (criticality === 'Prioridade Media') {
      requiredDaysForAction = 15;
    } else if (criticality === 'Prioridade Alta') {
      requiredDaysForAction = 5;
    }
    
    if (differenceInDays >= requiredDaysForAction) {
      // Send an email to the staff

      let anomalyId = anomaly.id;
      let anomalyDetails = `Anomaly ID: ${anomalyId}, Criticality: ${criticality}`;

      // Uncomment and fill out the following with your SMTP/mail info
      const transporter = nodemailer.createTransport({
        host: "smtp-mail.outlook.com",
        port: 587,
        secure: false, // Use `true` for port 465, `false` for all other ports
        tls: {
          ciphers:'SSLv3'
        },
        auth: {
          user: "notification.ti@3nf.com.br",
          pass: "notifica@office365",
        },
      });

      const mailOptions = {
        from: 'Sistema de Anomalias <notification.ti@3nf.com.br>',
        to: 'qualidade@3nf.com.br',
        cc:[anomaly.emailResp, 'dev01@3nf.com.br'],
        subject: `Alerta de Anomalia - Código: ${anomalyId}`,
        html: `
          <!doctype html>
            <html ⚡4email>
            <head>
                <meta charset="utf-8">
                <script async src="https://cdn.ampproject.org/v0.js"></script>
                <style amp-custom>
                    body {
                        font-family: Arial, sans-serif;
                        line-height: 1.6;
                        margin: 0;
                        padding: 0;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        height: 100vh;
                    }
                    .container {
                        padding: 20px;
                        border: 1px solid #ddd;
                        border-radius: 5px;
                        width: 21cm;
                        height: 29.7cm;
                        box-sizing: border-box;
                    }
                    .field {
                        margin-bottom: 15px;
                    }
                    .field-label {
                        font-weight: bold;
                    }
                    .header {
                        text-align: center;
                        margin-bottom: 20px;
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>Relatório de Anomalia - ${anomaly.criticalityAnomalies}</h1>
                    </div>
                    <div class="field">
                        <div class="field-label">Resumo da Anomalia:</div>
                        <div id="resumeAnomalie">${anomaly.resumeAnomalie}</div>
                    </div>
                    <div class="field">
                        <div class="field-label">Data do ocorrido:</div>
                        <div id="occurrenceDate">${anomaly}</div>
                    </div>
                    <div class="field">
                        <div class="field-label">Departamento Responsável:</div>
                        <div id="responsibleDepartment">${anomaly.departmentResp}</div>
                    </div>
                    <div class="field">
                        <div class="field-label">Tipo de Anomalia:</div>
                        <div id="anomalyType">${anomaly.typeAnomalie}</div>
                    </div>
                    <div class="field">
                        <div class="field-label">Base:</div>
                        <div id="base">${anomaly.base}</div>
                    </div>
                    <div class="field">
                        <div class="field-label">Local:</div>
                        <div id="location">${anomaly.place}</div>
                    </div>
                    <div class="field">
                        <div class="field-label">Tipo de Equipamento:</div>
                        <div id="equipmentType">${anomaly.equipament}</div>
                    </div>
                    <div class="field">
                        <div class="field-label">Nome do Equipamento:</div>
                        <div id="equipmentName">${anomaly.nameEquipament}</div>
                    </div>
                    <div class="field">
                        <div class="field-label">Impacto:</div>
                        <div id="impact">${anomaly.impact}</div>
                    </div>
                    <div class="field">
                        <div class="field-label">Motivo da Anomalia:</div>
                        <div id="anomalyReason">${anomaly.reasonAnomalie}</div>
                    </div>
                    <div class="field">
                        <div class="field-label">Envolvidos:</div>
                        <div id="involved">${anomaly.envolvedInAnomalie}</div>
                    </div>
                </div>
            </body>
            </html>
     
     
        `
        
      };

      transporter.sendMail(mailOptions, function(error, info){
        if (error) {
          console.log(`Error sending email for anomaly id ${anomalyId}`);
        } else {
          console.log(`Email sent for anomaly id ${anomalyId}`);
        }
      });
      
    }
  }
});

Parse.Cloud.beforeSave('controlChanges', async (req) => {
    if (!req.object.isNew()) {
      // don't assign id for existing objects
      return;
    }
  
    // generate a unique numerical id
    let uniqueId;
    let objectWithSameId;
    do {
      uniqueId = Math.floor(Math.random() * (MAX_ID - MIN_ID)) + MIN_ID;
      const query = new Parse.Query('controlChanges');
      query.equalTo('numericId', uniqueId);
      objectWithSameId = await query.first({ useMasterKey: true });
   } while (objectWithSameId);
  
    req.object.set('numericId', uniqueId);
});

Parse.Cloud.define('getNonConformityAnomalies', async () => {
  const Anomalies = Parse.Object.extend('Anomalies');

  // Query para purgatory.name nulo
  const queryNull = new Parse.Query(Anomalies);
  queryNull.doesNotExist('purgatory.name');

  // Query para purgatory.name vazio
  const queryEmpty = new Parse.Query(Anomalies);
  queryEmpty.equalTo('purgatory.name', '');

  // Combina as três condições
  const mainQuery = Parse.Query.or(queryNull, queryEmpty);

  try {
    const results = await mainQuery.find({ useMasterKey: true });
    return results.map(item => item.toJSON());
  } catch (error) {
    console.error('Error while fetching Anomalies', error);
    throw error;
  }
});

// Function to filter Anomalies where purgatory is "Anomalia"
Parse.Cloud.define('getAnomalyAnomalies', async () => {
  const Anomalies = Parse.Object.extend('Anomalies');
  const query = new Parse.Query(Anomalies);

  // Adobe Parse SDK uses MongoDB so we can use dot notation to query nested fields
  query.equalTo('purgatory.name', 'Anomalia');
  query.limit(1000);
  
  try {
    const results = await query.find({ useMasterKey: true });
    return results.map(item => item.toJSON()); // Convert Parse Objects to JSON
  } catch (error){
    console.error('Error while fetching Anomalies', error);
    throw error;
  }
});

Parse.Cloud.define('getOtherAnomalies', async () => {
  const Anomalies = Parse.Object.extend('Anomalies');
  
  // Cria queries para as categorias que devem ser INCLUÍDAS
  const nonConformityQuery = new Parse.Query(Anomalies);
  nonConformityQuery.equalTo('purgatory.name', 'Não Conformidade');

  const improvementQuery = new Parse.Query(Anomalies);
  improvementQuery.equalTo('purgatory.name', 'Oportunidade de Melhoria');

  // Combina as duas queries para inclusão
  const mainQuery = Parse.Query.or(nonConformityQuery, improvementQuery);
  mainQuery.limit(1000);
  mainQuery.include("reportFor")

  try {
    const results = await mainQuery.find({ useMasterKey: true });
    return results.map(item => item.toJSON()); // Converte Parse Objects para JSON
  } catch (error) {
    console.error('Error while fetching Anomalies', error);
    throw error;
  }
});

Parse.Cloud.define('updateInstrumentMedCalibration', async (req) => {
  const nodemailer = require('nodemailer');

  const useMasterKey = { useMasterKey: true };

  // ============================================================
  // CONFIGURAÇÕES
  // ============================================================

  const DRY_RUN = !!req.params?.dryRun;

  const now = req.params?.now
    ? new Date(req.params.now)
    : new Date();

  const NEAR_DUE_DAYS = Number.isFinite(req.params?.nearDays)
    ? Number(req.params.nearDays)
    : 60;

  // ============================================================
  // SMTP
  // ============================================================

  const transporter = nodemailer.createTransport({
    host: "smtp-mail.outlook.com",
    port: 587,
    secure: false,
    tls: {
      ciphers: 'SSLv3'
    },
    auth: {
      user: "notification.ti@3nf.com.br",
      pass: "notifica@office365",
    },
  });

  const DEFAULT_FROM =
    'Instrumentos & Calibração <notification.ti@3nf.com.br>';

  const DEFAULT_CC = [
    'qualidade@3nf.com.br',
    'dev01@3nf.com.br',
    'thomas_brayan10@hotmail.com'
  ];

  // ============================================================
  // FUNÇÕES AUXILIARES
  // ============================================================

  function fullMonthsDiff(start, end) {
    if (
      !(start instanceof Date) ||
      isNaN(start) ||
      !(end instanceof Date) ||
      isNaN(end)
    ) {
      return null;
    }

    let years =
      end.getUTCFullYear() -
      start.getUTCFullYear();

    let months =
      end.getUTCMonth() -
      start.getUTCMonth();

    let total = years * 12 + months;

    if (end.getUTCDate() < start.getUTCDate()) {
      total -= 1;
    }

    return total;
  }

  function daysUntil(target, base) {
    if (
      !(target instanceof Date) ||
      isNaN(target) ||
      !(base instanceof Date) ||
      isNaN(base)
    ) {
      return null;
    }

    const MS_PER_DAY = 24 * 60 * 60 * 1000;

    return Math.ceil(
      (target.getTime() - base.getTime()) / MS_PER_DAY
    );
  }

  function isValidEmail(s) {
    return (
      typeof s === 'string' &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)
    );
  }

  function fmtDateISO(d) {
    if (!(d instanceof Date) || isNaN(d)) {
      return '-';
    }

    return d.toISOString().slice(0, 10);
  }

  function vencimentoStatus(dias) {
    if (dias <= 0) {
      return 'Vencido';
    }

    return 'Próximo a vencer';
  }

  // ============================================================
  // DESTINATÁRIOS
  // ============================================================

  const perRecipient = new Map();

  // ============================================================
  // ESTATÍSTICAS
  // ============================================================

  const stats = {
    processed: 0,
    updated: 0,
    skipped: 0,
    errors: 0,

    recipients: 0,

    emailsSent: 0,
    emailErrors: 0,

    nearDays: NEAR_DUE_DAYS,

    now: now.toISOString(),

    inactiveSkipped: 0,

    dryRun: DRY_RUN,

    changed: []
  };

  // ============================================================
  // QUERY
  // ============================================================

  const query = new Parse.Query('instrumentMed');

  let buffer = [];

  await query.each(
    async (obj) => {

      stats.processed++;

      // ========================================================
      // CALIBRATION INTERVAL
      // ========================================================

      const ci = obj.get('calibrationInterval') || {};

      const start = ci?.date
        ? new Date(ci.date)
        : null;

      const end = ci?.validade
        ? new Date(ci.validade)
        : null;

      // Se não tiver datas válidas, ignora
      if (
        !start ||
        !end ||
        isNaN(start) ||
        isNaN(end)
      ) {
        stats.skipped++;
        return;
      }

      // ========================================================
      // CÁLCULOS
      // ========================================================

      const periodoMeses = fullMonthsDiff(
        now,
        end
      );

      const diasVencer = daysUntil(
        end,
        now
      );

      if (
        periodoMeses === null ||
        diasVencer === null
      ) {
        stats.skipped++;
        return;
      }

      // ========================================================
      // VALORES ANTIGOS
      // ========================================================

      const old_diasVencer =
        ci.diasVencer;

      const old_periodoMeses =
        ci.periodoMeses;

      // ========================================================
      // MERGE SEGURO
      // ========================================================

      ci.diasVencer = diasVencer;

      ci.periodoMeses = periodoMeses;

      obj.set(
        'calibrationInterval',
        ci
      );

      // ========================================================
      // AUDITORIA DAS ALTERAÇÕES
      // ========================================================

      if (
        old_diasVencer !== diasVencer ||
        old_periodoMeses !== periodoMeses
      ) {

        stats.changed.push({
          objectId: obj.id,

          old: {
            diasVencer:
              old_diasVencer ?? null,

            periodoMeses:
              old_periodoMeses ?? null
          },

          new: {
            diasVencer,
            periodoMeses
          }
        });

      }

      // ========================================================
      // STATUS DA CALIBRAÇÃO
      // ========================================================

      const ac =
        obj.get('avaliationCalibration') || {};

      const calibStatusRaw =
        (ac.status || '')
          .toString()
          .trim();

      const calibStatus =
        calibStatusRaw.toLowerCase();

      const isInativo =
        calibStatus === 'inativo';

      // ========================================================
      // INATIVO
      // ========================================================

      if (isInativo) {

        // Não envia e-mail
        // Mas continua atualizando diasVencer/periodoMeses

        stats.inactiveSkipped++;

      } else {

        // ======================================================
        // VERIFICA SE PRECISA NOTIFICAR
        // ======================================================

        const deveNotificar =
          (diasVencer <= 0) ||
          (
            diasVencer > 0 &&
            diasVencer <= NEAR_DUE_DAYS
          );

        if (deveNotificar) {

          const responsaveis =
            Array.isArray(ci.responsaveis)
              ? ci.responsaveis
              : [];

          // ====================================================
          // INFO DO INSTRUMENTO
          // ====================================================

          const infoMed =
            obj.get('infoMed') || {};

          const etiqueta =
            typeof infoMed.etiquetaIdentificacao === 'string'
              ? infoMed.etiquetaIdentificacao.trim()
              : '';

          const nSerieLacre =
            typeof infoMed.nSerieLacre === 'string'
              ? infoMed.nSerieLacre.trim()
              : '';

          // ====================================================
          // BASE / SETOR
          //
          // Caminho:
          // infoMed.localizacao.setor
          // ====================================================

          const base =
            infoMed?.localizacao?.setor
              ? String(
                  infoMed.localizacao.setor
                ).trim()
              : '-';

          // ====================================================
          // IDENTIFICAÇÃO
          // ====================================================

          const fallbackIdent =
            obj.get('name') ||
            obj.get('code') ||
            obj.get('tag') ||
            obj.get('assetId') ||
            '(sem identificação)';

          const instrumentoLabel =
            [
              etiqueta,
              nSerieLacre
            ]
              .filter(Boolean)
              .join(' - ') ||
            fallbackIdent;

          // ====================================================
          // ITEM PARA O E-MAIL
          // ====================================================

          const itemInfo = {

            objectId: obj.id,

            instrumentoLabel,

            code:
              obj.get('code') || null,

            tag:
              obj.get('tag') || null,

            assetId:
              obj.get('assetId') || null,

            // NOVO
            base,

            validade: end,

            diasVencer,

            statusVencimento:
              vencimentoStatus(diasVencer),

            calibStatus:
              calibStatusRaw || null
          };

          // ====================================================
          // RESPONSÁVEIS
          // ====================================================

          for (const r of responsaveis) {

            const email =
              (r && r.email)
                ? String(r.email).trim()
                : '';

            const name =
              (r && r.name)
                ? String(r.name).trim()
                : '';

            if (!isValidEmail(email)) {
              continue;
            }

            if (!perRecipient.has(email)) {

              perRecipient.set(
                email,
                {
                  name,
                  items: []
                }
              );

            }

            perRecipient
              .get(email)
              .items
              .push(itemInfo);

          }
        }
      }

      // ========================================================
      // BUFFER
      // ========================================================

      buffer.push(obj);

      // ========================================================
      // SALVA EM LOTES
      // ========================================================

      if (
        !DRY_RUN &&
        buffer.length >= 100
      ) {

        await Parse.Object.saveAll(
          buffer,
          useMasterKey
        );

        stats.updated +=
          buffer.length;

        buffer = [];
      }

    },
    {
      useMasterKey: true
    }
  );

  // ============================================================
  // SALVA RESTANTE DO BUFFER
  // ============================================================

  if (
    !DRY_RUN &&
    buffer.length
  ) {

    await Parse.Object.saveAll(
      buffer,
      useMasterKey
    );

    stats.updated +=
      buffer.length;

    buffer = [];
  }

  // ============================================================
  // E-MAIL
  // ============================================================

  stats.recipients =
    perRecipient.size;

  // ============================================================
  // HTML DO E-MAIL
  // ============================================================

  function buildEmailHTML(
    destName,
    items
  ) {

    const hojeStr =
      fmtDateISO(now);

    const totalVencidos =
      items.filter(
        i => i.diasVencer <= 0
      ).length;

    const totalProximos =
      items.filter(
        i => i.diasVencer > 0
      ).length;

    // ========================================================
    // ORDENAÇÃO
    // ========================================================

    const rows = items

      .sort(
        (a, b) =>
          a.diasVencer -
          b.diasVencer
      )

      .map(i => {

        const validadeStr =
          fmtDateISO(i.validade);

        return `
          <tr>

            <!-- Instrumento -->
            <td style="
              padding:8px;
              border:1px solid #e5e7eb;
            ">
              ${i.instrumentoLabel}
            </td>

            <!-- Base -->
            <td style="
              padding:8px;
              border:1px solid #e5e7eb;
            ">
              ${i.base || '-'}
            </td>

            <!-- Validade -->
            <td style="
              padding:8px;
              border:1px solid #e5e7eb;
              text-align:center;
            ">
              ${validadeStr}
            </td>

            <!-- Dias para vencer -->
            <td style="
              padding:8px;
              border:1px solid #e5e7eb;
              text-align:center;
            ">
              ${i.diasVencer}
            </td>

            <!-- Status -->
            <td style="
              padding:8px;
              border:1px solid #e5e7eb;
              text-align:center;
            ">
              ${i.statusVencimento}
            </td>

          </tr>
        `;

      })
      .join('');

    // ========================================================
    // HTML COMPLETO
    // ========================================================

    return `
      <!doctype html>

      <html>

      <head>

        <meta charset="utf-8" />

        <meta
          http-equiv="x-ua-compatible"
          content="ie=edge"
        />

        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />

        <title>
          Alerta de Calibração
        </title>

      </head>

      <body style="
        font-family:Arial,sans-serif;
        color:#111827;
        background:#f9fafb;
        padding:24px;
      ">

        <div style="
          max-width:900px;
          margin:0 auto;
          background:#ffffff;
          border:1px solid #e5e7eb;
          border-radius:8px;
          overflow:hidden;
        ">

          <!-- CABEÇALHO -->

          <div style="
            padding:16px 20px;
            border-bottom:1px solid #e5e7eb;
            background:#f3f4f6;
          ">

            <h2 style="
              margin:0;
              font-size:18px;
            ">
              Alerta de Calibração — ${hojeStr}
            </h2>

            <p style="
              margin:6px 0 0 0;
              font-size:13px;
            ">
              Responsável:
              ${destName || '(sem nome)'}
            </p>

          </div>

          <!-- CONTEÚDO -->

          <div style="
            padding:20px;
          ">

            <p style="
              margin-top:0;
            ">
              Olá${destName ? `, ${destName}` : ''}!
              Seguem instrumentos sob sua responsabilidade
              que estão
              <strong>vencidos</strong>
              ou
              <strong>próximos a vencer</strong>:
            </p>

            <!-- RESUMO -->

            <ul style="
              margin:8px 0 16px 20px;
              font-size:14px;
            ">

              <li>
                <strong>Vencidos:</strong>
                ${totalVencidos}
              </li>

              <li>
                <strong>
                  Próximos a vencer
                  (≤ ${NEAR_DUE_DAYS} dias):
                </strong>
                ${totalProximos}
              </li>

            </ul>

            <!-- TABELA -->

            <table style="
              border-collapse:collapse;
              width:100%;
              font-size:13px;
            ">

              <thead>

                <tr>

                  <th style="
                    padding:8px;
                    border:1px solid #e5e7eb;
                    text-align:left;
                    background:#f9fafb;
                  ">
                    Instrumento
                  </th>

                  <th style="
                    padding:8px;
                    border:1px solid #e5e7eb;
                    text-align:left;
                    background:#f9fafb;
                  ">
                    Base
                  </th>

                  <th style="
                    padding:8px;
                    border:1px solid #e5e7eb;
                    text-align:center;
                    background:#f9fafb;
                  ">
                    Validade
                  </th>

                  <th style="
                    padding:8px;
                    border:1px solid #e5fafb;
                    text-align:center;
                    background:#f9fafb;
                  ">
                    Dias p/ vencer
                  </th>

                  <th style="
                    padding:8px;
                    border:1px solid #e5e7eb;
                    text-align:center;
                    background:#f9fafb;
                  ">
                    Status
                  </th>

                </tr>

              </thead>

              <tbody>

                ${
                  rows ||
                  `
                    <tr>

                      <td
                        colspan="5"
                        style="
                          padding:12px;
                          border:1px solid #e5e7eb;
                          text-align:center;
                          color:#6b7280;
                        "
                      >
                        Nenhum item a exibir.
                      </td>

                    </tr>
                  `
                }

              </tbody>

            </table>

            <!-- RODAPÉ -->

            <p style="
              font-size:12px;
              color:#6b7280;
              margin-top:16px;
            ">
              *Este é um e-mail automático.
              Por favor, verifique a necessidade de
              agendamento ou atualização de calibração
              no sistema.
            </p>

          </div>

        </div>

      </body>

      </html>
    `;
  }

  // ============================================================
  // ENVIO DOS E-MAILS
  // ============================================================

  if (!DRY_RUN) {

    for (
      const [email, payload]
      of perRecipient.entries()
    ) {

      const items =
        payload.items || [];

      if (
        items.length === 0
      ) {
        continue;
      }

      const vencidos =
        items.filter(
          i => i.diasVencer <= 0
        ).length;

      const proximos =
        items.filter(
          i => i.diasVencer > 0
        ).length;

      const subject =
        `Alerta de Calibração — ` +
        `${vencidos} vencidos, ` +
        `${proximos} próximos ` +
        `(≤ ${NEAR_DUE_DAYS}d)`;

      const mailOptions = {

        from: DEFAULT_FROM,

        to: email,

        cc: DEFAULT_CC,

        subject,

        html:
          buildEmailHTML(
            payload.name,
            items
          )
      };

      try {

        await transporter.sendMail(
          mailOptions
        );

        stats.emailsSent++;

      } catch (err) {

        stats.emailErrors++;

        stats.errors++;

        console.error(
          `Erro ao enviar e-mail para ${email}:`,
          err
        );

      }
    }
  }

  // ============================================================
  // RETORNO
  // ============================================================

  return stats;

});


Parse.Cloud.define('getAnomaliesCharts', async (request) => {
  const { startDate, endDate, limitDepts } = request.params || {};

  // ---------- filtros para ANOMALIES (opcional por período) ----------
  const baseMatch = {};
  if (startDate || endDate) {
    baseMatch.createdAt = {};
    if (startDate) baseMatch.createdAt.$gte = new Date(startDate);
    if (endDate) baseMatch.createdAt.$lte = new Date(endDate);
  }

  const agg = (cls, pipeline) =>
    new Parse.Query(cls).aggregate(pipeline, { useMasterKey: true });

  const toChart = (rows) => ({
    labels: rows.map(r => (r.objectId == null || r.objectId === '' ? '—' : r.objectId)),
    data: rows.map(r => r.total || 0),
  });

  // ---------- helpers Anomalies ----------
  const byStatus = async (purgName) => {
    const rows = await agg('Anomalies', [
      { match: { ...baseMatch, 'purgatory.name': purgName } },
      { addFields: { statusKey: { $ifNull: ['$status.name', { $ifNull: ['$status', '—'] }] } } },
      { group: { objectId: '$statusKey', total: { $sum: 1 } } },
      { sort: { total: -1 } },
    ]);
    return { rows, chart: toChart(rows) };
  };

  const byDepartment = async (purgName) => {
    const rows = await agg('Anomalies', [
      { match: { ...baseMatch, 'purgatory.name': purgName } },
      { addFields: { deptKey: { $ifNull: ['$departmentResp.name', { $ifNull: ['$departmentResp', '—'] }] } } },
      { group: { objectId: '$deptKey', total: { $sum: 1 } } },
      { sort: { total: -1 } },
      ...(limitDepts ? [{ limit: Number(limitDepts) }] : []),
    ]);
    return toChart(rows);
  };

  
  // ---------- Anomalias por ano (base: Anomalies.date) ----------
  const anomaliesByYearRows = await agg('Anomalies', [
    // (opcional) contar apenas as do tipo "Anomalia"
    { match: { 'purgatory.name': 'Anomalia' } },
  
    // Converte "date" pra Date; se não der, usa createdAt como fallback
    {
      addFields: {
        dateBase: {
          $ifNull: [
            {
              $convert: {
                input: '$date',
                to: 'date',
                onError: null,
                onNull: null,
              },
            },
            '$createdAt',
          ],
        },
      },
    },
  
    // Se quiser respeitar startDate/endDate também nessa estatística (agora em dateBase):
    ...(startDate || endDate
      ? [
          {
            match: {
              dateBase: {
                ...(startDate ? { $gte: new Date(startDate) } : {}),
                ...(endDate ? { $lte: new Date(endDate) } : {}),
              },
            },
          },
        ]
      : []),
  
    // Remove nulos (por segurança)
    { match: { dateBase: { $ne: null } } },
  
    // Agrupa por ano
    { addFields: { yearKey: { $year: '$dateBase' } } },
    { group: { objectId: '$yearKey', total: { $sum: 1 } } },
  
    // Ordenação correta por ano (numérica)
    { addFields: { yearSort: { $toInt: '$objectId' } } },
    { sort: { yearSort: 1 } },
  ]);
  
  const anomaliesByYear = {
    labels: anomaliesByYearRows.map(r => String(r.objectId)),
    data: anomaliesByYearRows.map(r => r.total || 0),
  };

  // ---------- Anomalies: status + departamentos ----------
  const rncStatus = await byStatus('Não Conformidade');
  const anomStatus = await byStatus('Anomalia');
  const omStatus = await byStatus('Oportunidade de Melhoria')

  const rncTotal = rncStatus.rows.reduce((a, r) => a + (r.total || 0), 0);
  const anomaliesTotal = anomStatus.rows.reduce((a, r) => a + (r.total || 0), 0);
  const omTotal = omStatus.rows.reduce((a, r) => a + (r.total || 0), 0);
  
  const notAnalyzedRows = await agg('Anomalies', [
    {
      match: {
        ...baseMatch,
        $or: [
          { purgatory: { $exists: false } },
          { 'purgatory.name': { $exists: false } },
          { 'purgatory.name': null },
          { 'purgatory.name': '' },
        ],
      },
    },
    { group: { objectId: 'x', total: { $sum: 1 } } },
  ]);
  const notAnalyzed = notAnalyzedRows[0]?.total || 0;

  const rncByDepartment = await byDepartment('Não Conformidade'); // RNC's por Setor
  const anomaliesByDepartment = await byDepartment('Anomalia');   // Anomalias por Setor

  // ---------- instrumentMed ----------
  // Filtro para excluir status "Inativo"
  const instrumentStatusMatch = { 'avaliationCalibration.status': { $ne: 'Inativo' } };
  // Obs.: $ne também inclui documentos sem o campo. Se quiser case-insensitive, troque por:
  // const instrumentStatusMatch = { 'avaliationCalibration.status': { $not: { $regex: '^inativo$', $options: 'i' } } };

  // total de itens (apenas ativos)
  const instrumentTotalRows = await agg('instrumentMed', [
    { match: instrumentStatusMatch },
    { group: { objectId: 'x', total: { $sum: 1 } } },
  ]);
  const instrumentTotal = instrumentTotalRows[0]?.total || 0;

  // categorização por diasVencer (apenas ativos)
  const instrumentValidityRows = await agg('instrumentMed', [
    { match: instrumentStatusMatch },
    { addFields: { dias: '$calibrationInterval.diasVencer' } },
    {
      addFields: {
        validityCat: {
          $cond: [
            { $or: [{ $eq: ['$dias', null] }, { $eq: ['$dias', ''] }] },
            'Sem informação',
            {
              $switch: {
                branches: [
                  { case: { $lte: ['$dias', 0] }, then: 'Vencido' },
                  { case: { $and: [{ $gt: ['$dias', 0] }, { $lt: ['$dias', 60] }] }, then: 'Proximos a Vencer' },
                ],
                default: 'Dentro do Prazo',
              },
            },
          ],
        },
      },
    },
    { group: { objectId: '$validityCat', total: { $sum: 1 } } },
    { sort: { total: -1 } },
  ]);
  const instrumentByValidity = toChart(instrumentValidityRows);

  // converte diasVencer pra número (se vier string, nulo, etc.)
  const addDiasNumStage = {
    addFields: {
      diasNum: {
        $convert: {
          input: '$calibrationInterval.diasVencer',
          to: 'double',
          onError: null,
          onNull: null,
        }
      }
    }
  };
  
  // Próximos a vencer: 1..20 dias
  const nearRows = await agg('instrumentMed', [
    { match: instrumentStatusMatch },
    addDiasNumStage,
    { match: { diasNum: { $gt: 0, $lte: 20 } } },
    { group: { objectId: 'x', total: { $sum: 1 } } },
  ]);
  const instrumentNearToExpire = nearRows[0]?.total || 0;
  
  // Vencidos: <= 0 dias
  const expiredRows = await agg('instrumentMed', [
    { match: instrumentStatusMatch },
    addDiasNumStage,
    { match: { diasNum: { $lte: 0 } } },
    { group: { objectId: 'x', total: { $sum: 1 } } },
  ]);
  const instrumentExpired = expiredRows[0]?.total || 0;


  // ---------- Ações 5W2H pendentes / vencidas ----------
  const actionsMonitoring = [];

  const anomaliesWithActions = await agg('Anomalies', [
    {
      match: {
        status: {
          $in: [
            'Ainda não analisado',
            'Em tratativa',
            'Análise de eficácia'
          ]
        }
      }
    },
    {
      project: {
        numericId: 1,
        purgatory: 1,
        actionCorrectives: 1,
        status: 1
      }
    }
  ]);

  const today = new Date();

  for (const anomaly of anomaliesWithActions) {

    const actions = anomaly.actionCorrectives || [];

    for (const action of actions) {

      if (!action?.when) continue;

      const limitDate = new Date(action.when);

      const diffDays = Math.ceil(
        (limitDate.getTime() - today.getTime()) /
        (1000 * 60 * 60 * 24)
      );

      let statusAction = null;

      if (diffDays < 0) {
        statusAction = 'Vencido';
      } else if (diffDays <= 5) {
        statusAction = 'Proximo';
      }

      if (!statusAction) continue;

      actionsMonitoring.push({
        numericId: anomaly.numericId,
        dateLimit: action.when,
        respEmailAction: action.who || null,
        tipo: anomaly?.purgatory?.name || null,
        status: statusAction,
        daysToExpire: diffDays
      });
    }
  }

  // ---------- retorno ----------
  return {
    ok: true,
    // (1) Bloco Anomalies
    totals: { labels: ['RNC', 'Anomalia', 'Não analisadas', 'Oportunidade de Melhoria'], data: [rncTotal, anomaliesTotal, notAnalyzed, omTotal] },
    rncByStatus: rncStatus.chart,
    anomaliesByStatus: anomStatus.chart,
    rncByDepartment,
    anomaliesByDepartment,
    instrumentMed: {
      total: instrumentTotal,
      byValidity: instrumentByValidity,
      nearToExpire: instrumentNearToExpire,
      expired: instrumentExpired,
    },
    anomaliesByYear,
    actionsMonitoring,
    meta: {
      generatedAt: new Date().toISOString(),
      filters: { startDate, endDate, limitDepts: limitDepts ?? null, instrumentStatusExcluded: 'Inativo' },
    },
  };
});

const nodemailer = require("nodemailer");

function safeText(v, fallback = "-") {
  if (v === null || v === undefined) return fallback;
  const s = String(v).trim();
  return s.length ? s : fallback;
}

function replaceAllCompat(str, search, replacement) {
  return String(str).split(search).join(replacement);
}

function escapeHtml(str) {
  let s = String(str);
  s = replaceAllCompat(s, "&", "&amp;");
  s = replaceAllCompat(s, "<", "&lt;");
  s = replaceAllCompat(s, ">", "&gt;");
  s = replaceAllCompat(s, '"', "&quot;");
  s = replaceAllCompat(s, "'", "&#039;");
  return s;
}

function arrayToTableHtml(arr, columns) {
  if (!Array.isArray(arr) || arr.length === 0) return "";

  return `
    <table class="table">
      <thead>
        <tr>
          ${columns.map(col => `<th>${escapeHtml(col.label)}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${arr.map((item, index) => `
          <tr>
            ${columns.map(col => {
              let value;

              if (col.key === "__index") {
                value = index + 1;
              } else {
                value = item?.[col.key];
              }

              return `<td>${escapeHtml(safeText(value))}</td>`;
            }).join("")}
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function safeDateISO(v) {
  if (!v) return "-";
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("pt-BR", { timeZone: "America/Manaus" });
}

function normalizeArrayField(val) {
  if (!Array.isArray(val) || val.length === 0) return null;
  return val;
}

function listAsHtml(arr) {
  const isPrimitive = arr.every(
    (x) => ["string", "number", "boolean"].includes(typeof x) || x === null
  );

  if (isPrimitive) {
    return `<ul class="ul">${arr
      .map((x) => `<li>${escapeHtml(String(x))}</li>`)
      .join("")}</ul>`;
  }

  return `<ul class="ul">${arr
    .map((obj) => {
      if (obj && typeof obj === "object") {
        const rows = Object.entries(obj)
          .slice(0, 10)
          .map(
            ([k, v]) =>
              `<div class="kv"><span class="k">${escapeHtml(
                k
              )}:</span> <span class="v">${escapeHtml(String(v))}</span></div>`
          )
          .join("");
        return `<li><div class="obj">${rows}</div></li>`;
      }
      return `<li>${escapeHtml(String(obj))}</li>`;
    })
    .join("")}</ul>`;
}

function getUserLabel(parseUser) {
  if (!parseUser) return { name: "Sistema", email: "-" };

  const fullName = parseUser.get?.("fullName");
  const username = parseUser.get?.("username");
  const email = parseUser.get?.("email");

  return {
    name: safeText(fullName || username || "Usuário"),
    email: safeText(email),
  };
}


function buildAnomalyEmailHtml({ data, meta }) {
  const tipo = safeText(data.purgatory?.name);
  const classificacao = safeText(data.classifications?.name || data.classification?.name);
  const criticidade = safeText(data.criticalityAnomalie);
  const status = safeText(data.status);
  const base = safeText(data.base);
  const local = safeText(data.place);
  const depto = safeText(data.departmentResp);
  const tipoAnom = safeText(data.typeAnomalie);
  const equipamento = safeText(data.equipament);
  const nomeEquip = safeText(data.nameEquipament);
  const idNum = safeText(data.numericId);
  const objId = safeText(data.objectId);

  const reportForName =
    safeText(data.reportFor?.fullName) !== "-"
      ? safeText(data.reportFor?.fullName)
      : safeText(data.reportFor?.username);

  const reportForEmail = safeText(data.reportFor?.email);
  const emailResp = safeText(data.emailResp);

  const resumo = safeText(data.resumeAnomalie);
  const observacoes = safeText(data.observations);

  const dtOcorrencia = safeDateISO(data.date);
  const dtChecagem = safeDateISO(data.timeToCheck);
  const dtFinal = safeDateISO(data.dateToFinish);

  const arrays = [
    ["Ação imediata", normalizeArrayField(data.actionImmediate)],
    ["Ações corretivas", normalizeArrayField(data.actionCorrectives)],
    ["5 Porquês", normalizeArrayField(data.fiveWhys)],
    ["Análises/Evidências", normalizeArrayField(data.evidencesAnalises)],
    ["Arquivos", normalizeArrayField(data.archives)],
    ["Arquivos retratados", normalizeArrayField(data.archivesRetrated)],
    ["Image facts", normalizeArrayField(data.imageFacts)],
  ].filter(([, v]) => v);

  const arraysHtml = arrays.length
    ? arrays
        .map(
          ([label, arr]) => `
          <div class="section">
            <div class="section-title">${escapeHtml(label)}</div>
            <div class="section-body">${listAsHtml(arr)}</div>
          </div>
        `
        )
        .join("")
    : "";

  // Meta: ação e usuário que atualizou
  const actionBadge = meta.action === "UPDATE" ? "ATUALIZAÇÃO" : "CRIAÇÃO";
  const updatedByLine =
    meta.updatedByName !== "-"
      ? `${escapeHtml(meta.updatedByName)} <span class="muted">(${escapeHtml(meta.updatedByEmail)})</span>`
      : `<span class="muted">-</span>`;

  const createdByLine =
    reportForName !== "-"
      ? `${escapeHtml(reportForName)} <span class="muted">(${escapeHtml(reportForEmail)})</span>`
      : `<span class="muted">-</span>`;

  return `
  <!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width" />
      <style>
        body { margin:0; padding:0; background:#f6f8fb; font-family: Arial, Helvetica, sans-serif; color:#0f172a; }
        .wrap { padding:16px; }
        .card { max-width: 760px; margin: 0 auto; background:#ffffff; border:1px solid #e5e7eb; border-radius:12px; overflow:hidden; }
        .header { padding:14px 16px; background:#0b3a78; color:#fff; }
        .header-top { display:flex; gap:10px; align-items:center; justify-content:space-between; flex-wrap:wrap; }
        .badge { display:inline-block; padding:6px 10px; border-radius:999px; background:rgba(255,255,255,.14); font-size:12px; }
        .title { margin:8px 0 0; font-size:16px; font-weight:700; }
        .sub { margin:6px 0 0; font-size:12px; opacity:.9; }
        .content { padding:14px 16px; }
        .grid { display:flex; flex-wrap:wrap; gap:10px; }
        .pill { flex: 1 1 230px; border:1px solid #e5e7eb; border-radius:10px; padding:10px 12px; background:#fafafa; }
        .pill .k { font-size:11px; color:#475569; margin-bottom:4px; }
        .pill .v { font-size:13px; font-weight:700; color:#0f172a; }
        .section { margin-top:12px; border:1px solid #e5e7eb; border-radius:10px; overflow:hidden; }
        .section-title { background:#f1f5f9; padding:10px 12px; font-weight:700; font-size:12px; color:#0f172a; }
        .section-body { padding:10px 12px; font-size:13px; color:#0f172a; line-height:1.35; }
        .muted { color:#64748b; font-size:12px; font-weight:400; }
        .kv { margin: 2px 0; }
        .kv .k { color:#475569; font-weight:700; }
        .kv .v { color:#0f172a; }
        .ul { margin:8px 0 0; padding-left:18px; }
        .ul li { margin:4px 0; }
        .footer { padding:12px 16px; background:#f8fafc; border-top:1px solid #e5e7eb; }
        .small { font-size:11px; color:#64748b; }
        .hr { height:1px; background:#e5e7eb; margin:12px 0; border:0; }
        .table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
        }
        
        .table th {
          background: #f1f5f9;
          color: #0f172a;
          text-align: left;
          padding: 8px;
          border: 1px solid #e5e7eb;
          font-weight: 700;
        }
        
        .table td {
          padding: 8px;
          border: 1px solid #e5e7eb;
          vertical-align: top;
        }
        
        .table tr:nth-child(even) {
          background: #fafafa;
        }
      </style>
    </head>
    <body>
      <div class="wrap">
        <div class="card">
          <div class="header">
            <div class="header-top">
              <span class="badge">${escapeHtml(actionBadge)} • ${escapeHtml(tipo)} • ${escapeHtml(criticidade)}</span>
              <span class="badge">Status: ${escapeHtml(status)}</span>
            </div>
            <div class="title">Registro #${escapeHtml(idNum)} (${escapeHtml(objId)})</div>
            <div class="sub">Ocorrência: ${escapeHtml(dtOcorrencia)} • Base: ${escapeHtml(base)} • Local: ${escapeHtml(local)}</div>
          </div>

          <div class="content">
            <div class="grid">
              <div class="pill"><div class="k">Classificação</div><div class="v">${escapeHtml(classificacao)}</div></div>
              <div class="pill"><div class="k">Tipo</div><div class="v">${escapeHtml(tipoAnom)}</div></div>
              <div class="pill"><div class="k">Departamento responsável</div><div class="v">${escapeHtml(depto)}</div></div>
              <div class="pill"><div class="k">Equipamento</div><div class="v">${escapeHtml(equipamento)} • ${escapeHtml(nomeEquip)}</div></div>
              <div class="pill"><div class="k">Responsável (e-mail)</div><div class="v">${escapeHtml(emailResp)}</div></div>
              <div class="pill"><div class="k">Checagem / Conclusão</div><div class="v">${escapeHtml(dtChecagem)} → ${escapeHtml(dtFinal)}</div></div>

              <div class="pill"><div class="k">Criado por</div><div class="v">${createdByLine}</div></div>
              <div class="pill"><div class="k">Atualizado por</div><div class="v">${updatedByLine}</div></div>
              <div class="pill"><div class="k">Data do evento</div><div class="v">${escapeHtml(meta.eventAt)}</div></div>
            </div>

            <div class="section">
              <div class="section-title">Resumo da ocorrência</div>
              <div class="section-body">${escapeHtml(resumo)}</div>
            </div>

            ${
              observacoes !== "-"
                ? `
                  <div class="section">
                    <div class="section-title">Observações</div>
                    <div class="section-body">${escapeHtml(observacoes)}</div>
                  </div>
                `
                : ""
            }

            ${arraysHtml}

            ${Array.isArray(data.actionImmediate) && data.actionImmediate.length ? `
              <div class="section">
                <div class="section-title">Ação Imediata</div>
                <div class="section-body">
                  ${arrayToTableHtml(data.actionImmediate, [
                    { key: "__index", label: "#" },
                    { key: "description", label: "Descrição" },
                    { key: "responsible", label: "Responsável" },
                    { key: "deadline", label: "Prazo" }
                  ])}
                </div>
              </div>
            ` : ""}

            ${Array.isArray(data.fiveWhys) && data.fiveWhys.length ? `
              <div class="section">
                <div class="section-title">Análise – 5 Porquês</div>
                <div class="section-body">
                  ${arrayToTableHtml(data.fiveWhys, [
                    { key: "__index", label: "Porquê" },
                    { key: "question", label: "Pergunta" },
                    { key: "answer", label: "Resposta" }
                  ])}
                </div>
              </div>
            ` : ""}

            ${Array.isArray(data.actionCorrectives) && data.actionCorrectives.length ? `
              <div class="section">
                <div class="section-title">Ações Corretivas</div>
                <div class="section-body">
                  ${arrayToTableHtml(data.actionCorrectives, [
                    { key: "__index", label: "#" },
                    { key: "description", label: "Descrição" },
                    { key: "responsible", label: "Responsável" },
                    { key: "deadline", label: "Prazo" },
                    { key: "status", label: "Status" }
                  ])}
                </div>
              </div>
            ` : ""}

            <hr class="hr" />
            <div class="muted">E-mail gerado automaticamente pelo sistema de Qualidade.</div>
          </div>

          <div class="footer">
            <div class="small">
              ID interno: <strong>${escapeHtml(objId)}</strong> • Número: <strong>${escapeHtml(idNum)}</strong>
            </div>
          </div>
        </div>
      </div>
    </body>
  </html>
  `;
}


function createTransporter() {
  return nodemailer.createTransport({
    host: "smtp-mail.outlook.com",
    port: 587,
    secure: false,
    tls: { ciphers: "SSLv3" },
    auth: {
      user:  "notification.ti@3nf.com.br",
      pass:  "notifica@office365",
    },
  });
}

async function sendEmail({ to, subject, html }) {
  const transporter = createTransporter();
  await transporter.sendMail({
    from: "notification.ti@3nf.com.br",
    to,
    subject,
    html,
  });
}

function normalizeValue(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;

  // Date
  if (value instanceof Date) {
    return value.toISOString();
  }

  // Parse.Object (Pointer ou objeto completo)
  if (value && typeof value === "object" && typeof value.toJSON === "function") {
    return value.toJSON();
  }

  // Array
  if (Array.isArray(value)) {
    return value.map((item) => normalizeValue(item));
  }

  // Objeto comum
  if (typeof value === "object") {
    const obj = {};
    for (const key in value) {
      obj[key] = normalizeValue(value[key]);
    }
    return obj;
  }

  return value;
}

/**
 * Compara dois valores de forma profunda
 */
function isEqual(a, b) {
  return JSON.stringify(normalizeValue(a)) === JSON.stringify(normalizeValue(b));
}

/**
 * Retorna somente os campos que foram alterados
 */
function getChangedFields(request) {
  // Se for CREATE, não existe original
  if (!request.original) {
    return {
      action: "CREATE",
      fields: ["Registro criado"],
      details: {
        created: true,
      },
    };
  }

  const current = request.object;
  const original = request.original;

  // Campos do objeto atual
  const keys = Object.keys(current.toJSON());

  const changes = {};

  for (const key of keys) {
    // Ignora campos automáticos
    if ([
      "updatedAt",
      "createdAt",
      "lastUpdatedAt",
      "logs"
    ].includes(key)) {
      continue;
    }

    const newValue = normalizeValue(current.get(key));
    const oldValue = normalizeValue(original.get(key));

    if (!isEqual(oldValue, newValue)) {
      changes[key] = {
        before: oldValue,
        after: newValue,
      };
    }
  }

  return {
    action: "UPDATE",
    fields: Object.keys(changes),
    details: changes,
  };
}
/**
 * Trigger: roda em CREATE e UPDATE
 */
Parse.Cloud.afterSave("Anomalies", async (request) => {
  // Evita loop quando o próprio Cloud Code salva os logs
  if (request.context && request.context.skipEmailAndLog) {
    return;
  }
  
  const obj = request.object;

  // Identifica ação
  const isUpdate = !!request.original;
  const action = isUpdate ? "UPDATE" : "CREATE";

  // Usuário que disparou a operação (update/create)
  const u = getUserLabel(request.user);

  // reportFor (quem criou) vem do objeto
  const reportFor = obj.get("reportFor");

  const data = {
    objectId: obj.id,
    numericId: obj.get("numericId"),
    purgatory: obj.get("purgatory"),
    classifications: obj.get("classifications") || obj.get("classification"),
    classification: obj.get("classification"),
    criticalityAnomalie: obj.get("criticalityAnomalie"),
    status: obj.get("status"),
    date: obj.get("date"),
    timeToCheck: obj.get("timeToCheck"),
    dateToFinish: obj.get("dateToFinish"),
    base: obj.get("base"),
    place: obj.get("place"),
    departmentResp: obj.get("departmentResp"),
    typeAnomalie: obj.get("typeAnomalie"),
    equipament: obj.get("equipament"),
    nameEquipament: obj.get("nameEquipament"),
    emailResp: obj.get("emailResp"),
    reportFor: reportFor,

    resumeAnomalie: obj.get("resumeAnomalie"),
    observations: obj.get("observations"),

    archives: obj.get("archives"),
    imageFacts: obj.get("imageFacts"),
    archivesRetrated: obj.get("archivesRetrated"),
    actionImmediate: obj.get("actionImmediate"),
    actionCorrectives: obj.get("actionCorrectives"),
    fiveWhys: obj.get("fiveWhys"),
    evidencesAnalises: obj.get("evidencesAnalises"),
  };

  // Destinatários fixos (como você pediu)
  const to = ["dev01@3nf.com.br", "qualidadegrupo@3nf.com.br"];

  const tipo = safeText(data.purgatory?.name);
  const idNum = safeText(data.numericId, data.objectId);

  const subject = `[${action}] [${tipo}] #${idNum} • ${safeText(data.criticalityAnomalie)} • ${safeText(data.base)} / ${safeText(data.place)}`;

  const html = buildAnomalyEmailHtml({
    data,
    meta: {
      action,
      updatedByName: u.name,
      updatedByEmail: u.email,
      eventAt: safeDateISO(new Date()), // quando o trigger rodou
    },
  });

  try {
    await sendEmail({ to, subject, html });

     /**
     * ========================================
     * REGISTRO DE LOGS
     * ========================================
     */
    const user = request.user;

    // Se não houver usuário, não registra log
    if (user) {
      // Obtém alterações realizadas
      const changes = getChangedFields(request);

      // Estrutura do log
      const logEntry = {
        user: safeText(
          user.get("fullName") ||
          user.get("username") ||
          "Sistema"
        ),
        objectId: user.id,
        email: safeText(user.get("email")),
        action: changes.action, // CREATE ou UPDATE
        date: new Date().toISOString(),

        /**
         * Estrutura das alterações:
         * {
         *   fields: ["status", "observations"],
         *   details: {
         *     status: {
         *       before: "Aberto",
         *       after: "Fechado"
         *     },
         *     observations: {
         *       before: "",
         *       after: "Ocorrência concluída."
         *     }
         *   }
         * }
         */
        alteracoes: {
          fields: changes.fields,
          details: changes.details,
        },
      };

      // Recupera logs existentes
      const currentLogs = obj.get("logs") || [];

      // Adiciona novo log
      currentLogs.push(logEntry);

      // Salva sem disparar novamente o afterSave
      await obj.save(
        { logs: currentLogs },
        {
          useMasterKey: true,
          context: {
            skipEmailAndLog: true,
          },
        }
      );
    }
  } catch (err) {
    console.error("Falha ao enviar e-mail de anomalia:", err);
  }
});

Parse.Cloud.define('getAllNameEquipaments', async () => {
  const Anomalies = Parse.Object.extend('Anomalies');
  const query = new Parse.Query(Anomalies);

  // 🔹 Não filtra nada, pega tudo
  query.limit(1000);

  // 🔹 Opcional: melhora performance, só traz esse campo
  query.select('nameEquipament');

  try {
    const results = await query.find({ useMasterKey: true });

    // 🔹 Extrai somente o campo nameEquipament (string)
    const nameEquipaments = results.map(item =>
      item.get('nameEquipament')
    );

    return {
      total: nameEquipaments.length, // deve retornar 431
      data: nameEquipaments
    };
  } catch (error) {
    throw new Error(`Erro ao buscar nameEquipaments: ${error.message}`);
  }
});

Parse.Cloud.define("getToleranceByType", async (request) => {
  const type = request.params.type;

  if (!type) {
    throw new Error("Parâmetro 'type' é obrigatório.");
  }

  const ToleranceList = Parse.Object.extend("tolerancesList");
  const query = new Parse.Query(ToleranceList);

  query.equalTo("type", type);

  try {
    const result = await query.first();

    if (!result) {
      throw new Error(`Nenhum item encontrado para o tipo: ${type}`);
    }

    let response = {
      id: result.id,
      type: result.get("type"),
      value: result.get("value")
    };

    // 🔥 condição especial para Explosímetro
    if (type === "Explosímetro") {
      const ids = [
        "qhDxqAKbIW",
        "VoIbnSBCCy",
        "nKz2XAHyKY",
        "hpK3hUXs6S"
      ];

      const subQuery = new Parse.Query(ToleranceList);
      subQuery.containedIn("objectId", ids);

      const subResults = await subQuery.find();

      const subitens = subResults.map(item => ({
        id: item.id,
        type: item.get("type"),
        value: item.get("value")
      }));

      response.subitens = subitens;
    }

    return response;

  } catch (error) {
    throw new Error("Erro ao buscar tolerância: " + error.message);
  }
});

Parse.Cloud.define("exportInstrumentMedExcel", async (request) => {
  const { masterKey } = { masterKey: true };

  try {
    // Buscar todos os registros da classe InstrumentMed
    const InstrumentMed = Parse.Object.extend("instrumentMed");
    const query = new Parse.Query(InstrumentMed);
    query.limit(1000); // ajuste conforme necessidade
    query.ascending("equipamentName");

    const results = await query.find({ useMasterKey: true });

    // Criar workbook e worksheet
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ChatGPT";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet("Instrumentos");

    // Definir colunas
    worksheet.columns = [
      { header: "Object ID", key: "objectId", width: 18 },
      { header: "Nome do Equipamento", key: "equipamentName", width: 35 },
      { header: "Descrição", key: "description", width: 30 },

      // Informações do Instrumento
      { header: "Setor", key: "setor", width: 25 },
      { header: "Marca", key: "marca", width: 20 },
      { header: "Modelo", key: "modelo", width: 25 },
      { header: "Nº Série/Lacre", key: "nSerieLacre", width: 25 },
      { header: "Etiqueta Identificação", key: "etiquetaIdentificacao", width: 25 },
      { header: "Faixa de Medição", key: "faixaMedicao", width: 25 },
      { header: "Resolução", key: "resolucao", width: 15 },
      { header: "Classe", key: "classe", width: 15 },
      { header: "Localização - Setor", key: "localizacaoSetor", width: 25 },
      { header: "Localização - Responsável", key: "localizacaoResponsavel", width: 25 },

      // Tolerâncias (convertidas para texto)
      { header: "Tolerâncias", key: "tolerancias", width: 80 },

      // Intervalo de Calibração
      { header: "Data da Calibração", key: "dataCalibracao", width: 20 },
      { header: "Validade", key: "validade", width: 20 },
      { header: "Dias para Vencer", key: "diasVencer", width: 15 },
      { header: "Período (Meses)", key: "periodoMeses", width: 15 },
      { header: "Responsáveis", key: "responsaveis", width: 50 },

      // Resultados da Calibração
      { header: "Laboratório / Engenheiro", key: "laboratorioEngenheiro", width: 40 },
      { header: "Certificado / ART", key: "nCertificadoArt", width: 25 },

      // Avaliação da Calibração
      { header: "Status", key: "status", width: 20 },
      { header: "Documento", key: "documento", width: 60 },
      { header: "Ações Tomadas", key: "acoesTomadas", width: 30 },
      { header: "Quais Ações", key: "quaisAcoes", width: 30 },

      // Informações Gerais
      { header: "Observações", key: "obs", width: 40 },
      { header: "Entregue Para", key: "entreguePara", width: 25 },

      // Datas do Parse
      { header: "Criado em", key: "createdAt", width: 20 },
      { header: "Atualizado em", key: "updatedAt", width: 20 },
    ];

    // Estilo do cabeçalho
    const headerRow = worksheet.getRow(1);
    headerRow.height = 25;

    headerRow.eachCell((cell) => {
      cell.font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "1F4E78" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true,
      };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });

    // Função para formatar data
    const formatDate = (date) => {
      if (!date) return "";
      const d = new Date(date);

      const day = String(d.getDate()).padStart(2, "0");
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const year = d.getFullYear();

      return `${day}/${month}/${year}`;
    };

    // Adicionar linhas
    for (const item of results) {
      const data = item.toJSON();

      const infoMed = data.infoMed || {};
      const calibrationInterval = data.calibrationInterval || {};
      const calibrationResults = data.calibrationResults || {};
      const avaliationCalibration = data.avaliationCalibration || {};

      // Montar string das tolerâncias
      const tolerancias = (infoMed.tolerances || [])
        .map((tol) => {
          return `Faixa de Med.: ${tol.pressao ?? ""}, Emax: ${tol.emax ?? ""}, Incerteza Expandida: ${tol.errorF ?? ""}`;
        })
        .join(" | ");

      // Montar string dos responsáveis
      const responsaveis = (calibrationInterval.responsaveis || [])
        .map((r) => `${r.name || ""} (${r.email || ""})`)
        .join(", ");

      // URL do documento
      const documento =
        avaliationCalibration.document?.location ||
        avaliationCalibration.document?.originalname ||
        "";

      // Adicionar linha
      worksheet.addRow({
        objectId: data.objectId || "",
        equipamentName: data.equipamentName || "",
        description: data.description || "",

        setor: infoMed.setor?.name || "",
        marca: infoMed.marca || "",
        modelo: infoMed.modelo || "",
        nSerieLacre: infoMed.nSerieLacre || "",
        etiquetaIdentificacao: infoMed.etiquetaIdentificacao || "",
        faixaMedicao: infoMed.faixaMedicao || "",
        resolucao: infoMed.resolucao?.valor ?? "",
        classe: infoMed.classe || "",
        localizacaoSetor: infoMed.localizacao?.setor || "",
        localizacaoResponsavel:
          infoMed.localizacao?.responsavel || "",

        tolerancias,

        dataCalibracao: formatDate(calibrationInterval.date),
        validade: formatDate(calibrationInterval.validade),
        diasVencer: calibrationInterval.diasVencer ?? "",
        periodoMeses: calibrationInterval.periodoMeses ?? "",
        responsaveis,

        laboratorioEngenheiro:
          calibrationResults.laboratorioEngenheiro || "",
        nCertificadoArt:
          calibrationResults.nCertificadoArt || "",

        status: avaliationCalibration.status || "",
        documento,
        acoesTomadas:
          avaliationCalibration.acoesTomadas || "",
        quaisAcoes:
          avaliationCalibration.quaisAcoes || "",

        obs: data.obs || "",
        entreguePara: data.entreguePara || "",

        createdAt: formatDate(data.createdAt),
        updatedAt: formatDate(data.updatedAt),
      });
    }

    // Formatação das linhas de dados
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      row.eachCell((cell) => {
        cell.alignment = {
          vertical: "top",
          horizontal: "left",
          wrapText: true,
        };

        cell.border = {
          top: { style: "thin", color: { argb: "D9D9D9" } },
          left: { style: "thin", color: { argb: "D9D9D9" } },
          bottom: { style: "thin", color: { argb: "D9D9D9" } },
          right: { style: "thin", color: { argb: "D9D9D9" } },
        };
      });
    });

    // Aplicar filtro automático
    const lastColumn = worksheet.columns.length;
    const lastColumnLetter = worksheet.getColumn(lastColumn).letter;
    
    worksheet.autoFilter = {
      from: "A1",
      to: `${lastColumnLetter}1`,
    };

    // Congelar cabeçalho
    worksheet.views = [
      {
        state: "frozen",
        ySplit: 1,
      },
    ];

   // Gerar o arquivo Excel em memória
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    
    // Criar nome do arquivo
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    
    const fileName = `InstrumentMed_${year}-${month}-${day}.xlsx`;
    
    // Retornar o arquivo em Base64
    return {
      success: true,
      totalRecords: results.length,
      fileName,
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      data: Buffer.from(new Uint8Array(arrayBuffer)).toString("base64"),
    };
  } catch (error) {
    throw new Error(`Erro ao gerar Excel: ${error.message}`);
  }
});


// =====================================================================
// =====================================================================
//  MÓDULO DE CHECKLIST (2 passos, não conformidades, liberação pelo gestor)
//  Fica dentro de um bloco isolado (IIFE) para que os nomes internos
//  (vazio, avaliar, enviarEmail...) não colidam com o resto do arquivo.
//  Usa o mesmo SMTP das outras funções (createTransporter, acima).
// =====================================================================
// =====================================================================
(() => {

// Endereço do Qualifix usado nos links dos e-mails (ex.: https://qualifix.3nf.com.br)
const CHECKLIST_APP_URL = process.env.APP_URL || 'https://qualifix.3nf.com.br';
const CHECKLIST_FROM = 'Qualifix Checklist <notification.ti@3nf.com.br>';

// ------------------------- Regras -------------------------
const PESOS = { baixa: 1, media: 3, alta: 10 };
const LEGADO = { leve: 'baixa', moderado: 'media', critico: 'alta' };
const normCrit = (c) => LEGADO[c] || c;
const CRIT_LABEL = { baixa: 'BAIXA', media: 'MÉDIA', alta: 'ALTA' };

const STATUS = {
    P1_BLOQ: 'Passo 1 bloqueado',
    AG_P2: 'Aguardando passo 2',
    P2_BLOQ: 'Passo 2 bloqueado',
    LIBERADO: 'Liberado',
    LIB_PEND: 'Liberado pelo Gestor',
};
const STATUS_LIB_PEND_LEGADO = 'Liberado com pendência'; // nome antigo, ainda pode existir em registros
const STATUS_ABERTOS = [STATUS.P1_BLOQ, STATUS.AG_P2, STATUS.P2_BLOQ];
const CRIT_BLOQUEIA = ['alta', 'media', 'critico', 'moderado']; // ALTA e MÉDIA bloqueiam (inclui nomes antigos)
const PRAZO_BAIXA_DIAS = 120;
const bloqueiaCrit = (c) => CRIT_BLOQUEIA.includes(c);
const PLANO = { ABERTO: 'Aberto', AGUARDANDO: 'Aguardando aprovação', REPROVADO: 'Reprovado', APROVADO: 'Aprovado' };
// NC "tratada" = já tem o depois enviado (aguardando ou aprovada). Só as NÃO tratadas seguram a embarcação;
// a aprovação da Qualidade continua existindo, mas não trava o fluxo.
const PLANO_NAO_TRATADO = [PLANO.ABERTO, PLANO.REPROVADO];
const CONFORMIDADE_LABEL = { conforme: 'Conforme', nao_conforme: 'Não conforme', na: 'N/A' };

function vazio(v) {
    return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
}

function isNaoConforme(item, valor) {
    if (vazio(valor)) return false;
    switch (item.tipo) {
        case 'conformidade':
            return valor === 'nao_conforme';
        case 'select':
            return !!(item.opcoes || []).find((o) => o.label === valor && o.naoConforme);
        case 'numero': {
            const n = Number(valor);
            if (item.min !== null && item.min !== undefined && n < item.min) return true;
            if (item.max !== null && item.max !== undefined && n > item.max) return true;
            return false;
        }
        default:
            return false;
    }
}

function avaliar(respostas) {
    const nc = { baixa: 0, media: 0, alta: 0 };
    let pontuacao = 0;
    respostas.forEach((r) => {
        if (r.naoConforme && nc[r.criticidade] !== undefined) {
            nc[r.criticidade]++;
            pontuacao += PESOS[r.criticidade];
        }
    });
    const totalNaoConformes = nc.baixa + nc.media + nc.alta;
    // só ALTA e MÉDIA bloqueiam; BAIXA gera plano com prazo, sem bloquear
    const bloqueado = nc.alta > 0 || nc.media > 0;
    const resultado = bloqueado ? 'Crítico' : totalNaoConformes > 0 ? 'Liberado com ressalvas' : 'Liberado';
    return { pontuacao, ncPorCriticidade: nc, totalNaoConformes, resultado, bloqueado };
}

/** Resposta positiva: item avaliado, preenchido e conforme (N/A não conta). */
function respostaPositiva(item, valor) {
    if (!['conformidade', 'select', 'numero'].includes(item.tipo) || vazio(valor)) return false;
    if (item.tipo === 'conformidade') return valor === 'conforme';
    return !isNaoConforme(item, valor);
}

/** Planos ainda não aprovados desta embarcação (de qualquer checklist). */
async function planosAbertosDoObjeto(objetoId, objetoNome) {
    const filtros = [];
    if (objetoId) filtros.push(new Parse.Query('ChecklistActionPlan').equalTo('objetoId', objetoId));
    if (objetoNome) filtros.push(new Parse.Query('ChecklistActionPlan').equalTo('objeto', objetoNome));
    if (!filtros.length) return [];
    return Parse.Query.or(...filtros)
        .notEqualTo('status', PLANO.APROVADO)
        .include('execution')
        .ascending('createdAt')
        .limit(1000)
        .find({ useMasterKey: true });
}

const somaDias = (d, dias) => new Date(new Date(d).getTime() + dias * 86400000);

function valorLegivel(r) {
    if (r.tipo === 'foto') return `${(r.evidencias || []).length} foto(s)`;
    if (r.tipo === 'assinatura') {
        const ass = Array.isArray(r.valor) ? r.valor : [];
        return ass.length ? `${ass.length} assinatura(s): ${ass.map((a) => a.nome).filter(Boolean).join(', ')}` : '-';
    }
    if (vazio(r.valor)) return '-';
    if (r.tipo === 'conformidade') return CONFORMIDADE_LABEL[r.valor] || r.valor;
    if (r.tipo === 'data') return new Date(r.valor).toLocaleDateString('pt-BR');
    if (r.tipo === 'numero' && r.unidade) return `${r.valor} ${r.unidade}`;
    return String(r.valor);
}

// ------------------------- Usuário -------------------------
function exigirUsuario(request) {
    if (!request.user) throw new Parse.Error(209, 'Sua sessão expirou. Saia e faça login novamente.');
    return request.user;
}
const nomeUsuario = (u) => (u && (u.get('fullName') || u.get('name') || u.get('username'))) || 'sistema';
const isQualidade = (u) => ['Qualidade', 'ADMINISTRACAO'].includes(u.get('department'));
const emailUsuario = (u) => String(u.get('email') || u.get('username') || '').trim().toLowerCase();
const norm = (v) => String(v || '').trim().toLowerCase();
/** A conta é do gestor se o e-mail OU o usuário (login) da conta for o e-mail escolhido na solicitação. */
const usuarioEhGestor = (u, gestorEmail) => [u.get('email'), u.get('username')].map(norm).includes(norm(gestorEmail));

async function conferirSenha(username, password) {
    if (!password) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Informe sua senha.');
    try {
        if (typeof Parse.User.verifyPassword === 'function') {
            await Parse.User.verifyPassword(username, password, { useMasterKey: true });
            return;
        }
        const u = await Parse.User.logIn(username, password);
        const s = await new Parse.Query('_Session').equalTo('sessionToken', u.getSessionToken()).first({ useMasterKey: true });
        if (s) await s.destroy({ useMasterKey: true });
    } catch (e) {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Senha incorreta.');
    }
}

function addHistorico(obj, acao, user) {
    obj.add('historico', { em: new Date().toISOString(), por: nomeUsuario(user), acao });
}

// ------------------------- E-mail -------------------------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function linkAssinatura(executionId) {
    return `${CHECKLIST_APP_URL.replace(/\/$/, '')}/checklists/assinar/${executionId}`;
}

function link(params) {
    const base = CHECKLIST_APP_URL.replace(/\/$/, '');
    return `${base}/checklists?${new URLSearchParams(params).toString()}`;
}

function htmlEmail(titulo, linhas, botaoTexto, url) {
    const rows = linhas
        .map(([k, v]) => `<tr><td style="padding:6px 12px;color:#666">${esc(k)}</td><td style="padding:6px 12px"><b>${esc(v)}</b></td></tr>`)
        .join('');
    return `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto">
      <h2 style="color:#222">${esc(titulo)}</h2>
      <table style="border-collapse:collapse;background:#f7f7f7;border-radius:8px;width:100%">${rows}</table>
      <p style="margin:24px 0">
        <a href="${esc(url)}" style="background:#f97316;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">${esc(botaoTexto)}</a>
      </p>
      <p style="color:#999;font-size:12px">E-mail automático do Qualifix — não responda.</p>
    </div>`;
}

/** Retorna true se enviou. Falha de e-mail nunca interrompe o fluxo. */
async function enviarEmail(to, subject, html) {
    const dest = (Array.isArray(to) ? to : [to]).filter(Boolean);
    if (!dest.length) return false;
    try {
        await createTransporter().sendMail({ from: CHECKLIST_FROM, to: dest.join(','), subject, html });
        return true;
    } catch (e) {
        console.error('[checklist] erro ao enviar e-mail', e);
        return false;
    }
}

async function getConfig() {
    const c = await new Parse.Query('ChecklistConfig').first({ useMasterKey: true });
    return {
        gestoresEmails: (c && c.get('gestoresEmails')) || [],
        qualidadeEmails: (c && c.get('qualidadeEmails')) || [],
    };
}

// ------------------------- Status -------------------------
/** Depois de tratar/aprovar/excluir uma NC: se não há NC ALTA/MÉDIA sem tratamento no passo bloqueado, avança. */
async function atualizarStatusExecucao(execPointer, user) {
    const exec = await new Parse.Query('ChecklistExecution').get(execPointer.id, { useMasterKey: true });
    const status = exec.get('status');
    if (status !== STATUS.P1_BLOQ && status !== STATUS.P2_BLOQ) return exec;

    const passo = status === STATUS.P1_BLOQ ? 1 : 2;
    const pendentes = await new Parse.Query('ChecklistActionPlan')
        .equalTo('execution', exec)
        .equalTo('passo', passo)
        .containedIn('criticidade', CRIT_BLOQUEIA)
        .containedIn('status', PLANO_NAO_TRATADO)
        .count({ useMasterKey: true });
    if (pendentes > 0) return exec;

    if (passo === 1) {
        exec.set('status', STATUS.AG_P2);
        exec.set('etapaAtual', 2);
        addHistorico(exec, 'Não conformidades do passo 1 tratadas — passo 2 liberado', user);
    } else {
        let aindaAbertas = 0;
        if (exec.get('liberadoGestorPasso1')) {
            aindaAbertas = await new Parse.Query('ChecklistActionPlan')
                .equalTo('execution', exec)
                .containedIn('criticidade', CRIT_BLOQUEIA)
                .containedIn('status', PLANO_NAO_TRATADO)
                .count({ useMasterKey: true });
        }
        exec.set('status', aindaAbertas ? STATUS.LIB_PEND : STATUS.LIBERADO);
        exec.set('etapaAtual', null);
        exec.set('dataLiberacao', new Date());
        addHistorico(
            exec,
            aindaAbertas
                ? `Não conformidades do passo 2 tratadas — checklist "${STATUS.LIB_PEND}" (${aindaAbertas} NC do passo 1 liberada(s) pelo gestor ainda em aberto)`
                : 'Não conformidades do passo 2 tratadas — checklist liberado',
            user
        );
    }
    const lp = exec.get('liberacaoPendencia');
    if (lp && lp.status === 'Solicitada') {
        exec.set('liberacaoPendencia', { ...lp, status: 'Cancelada', canceladaEm: new Date().toISOString() });
    }
    await exec.save(null, { useMasterKey: true });
    return exec;
}

Parse.Cloud.beforeSave('ChecklistActionPlan', async (req) => {
    if (req.object.get('numericId')) return;
    let uniqueId;
    let existente;
    do {
        uniqueId = Math.floor(Math.random() * (MAX_ID - MIN_ID)) + MIN_ID;
        existente = await new Parse.Query('ChecklistActionPlan').equalTo('numericId', uniqueId).first({ useMasterKey: true });
    } while (existente);
    req.object.set('numericId', uniqueId);
});

// =====================================================================
// 1) Registrar passo 1 (chegada) ou passo 2 (saída)
// params: { passo, templateId (passo 1), executionId (passo 2), objetoId (passo 1),
//           localidadeId, localidade, executadoPor, respostas: [{id, valor, obs, evidencias}], obs }
// =====================================================================
Parse.Cloud.define('checklistRegistrarPasso', async (request) => {
    const user = exigirUsuario(request);
    const p = request.params;
    const passo = Number(p.passo);
    if (passo !== 1 && passo !== 2) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Passo inválido.');
    if (!String(p.localidade || '').trim()) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Informe a localidade.');
    const executadoPor = nomeUsuario(user); // sempre o usuário logado (não editável)

    let exec;
    let itens;

    if (passo === 1) {
        const template = await new Parse.Query('ChecklistTemplate').get(p.templateId, { useMasterKey: true });
        if (template.get('ativo') === false) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Este checklist está inativo.');
        const objeto = (template.get('objetos') || []).find((o) => o.objectId === p.objetoId);
        if (!objeto) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Selecione uma embarcação/objeto válido para este checklist.');

        // não permite dois checklists em andamento para a mesma embarcação
        const emAndamento = await Parse.Query.or(
            new Parse.Query('ChecklistExecution').equalTo('objetoId', objeto.objectId),
            new Parse.Query('ChecklistExecution').equalTo('objeto', objeto.nome)
        )
            .containedIn('status', STATUS_ABERTOS)
            .first({ useMasterKey: true });
        if (emAndamento) {
            throw new Parse.Error(
                Parse.Error.VALIDATION_ERROR,
                `${objeto.nome} já tem um checklist em andamento ("${emAndamento.get('templateName')}" — ${emAndamento.get('status')}). Conclua-o antes de abrir outro.`
            );
        }

        itens = template.get('items') || [];
        exec = new Parse.Object('ChecklistExecution');
        exec.set('template', template);
        exec.set('templateName', template.get('name'));
        exec.set('objetoId', objeto.objectId);
        exec.set('objeto', objeto.nome);
        exec.set('historico', []);
    } else {
        exec = await new Parse.Query('ChecklistExecution').get(p.executionId, { useMasterKey: true });
        if (exec.get('status') !== STATUS.AG_P2) {
            throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `O passo 2 não está liberado (status: ${exec.get('status')}).`);
        }
        // passo 2 avalia exatamente os mesmos itens do passo 1
        itens = (exec.get('passo1').respostas || []).map((r) => {
            const { valor, naoConforme, obs, evidencias, planoId, planoNumero, reaberta, ...item } = r;
            return item;
        });
    }

    // Planos ainda abertos desta embarcação: o item correspondente entra já
    // preenchido (com a identificação do plano) e NÃO abre plano novo.
    const todasAbertas = await planosAbertosDoObjeto(exec.get('objetoId'), exec.get('objeto'));
    // NC ainda não tratada: o item entra preenchido e travado
    const abertos = todasAbertas.filter((pl) => PLANO_NAO_TRATADO.includes(pl.get('status')));
    const planoPorItem = new Map();
    for (const pl of abertos) if (!planoPorItem.has(pl.get('itemId'))) planoPorItem.set(pl.get('itemId'), pl);
    // NC já tratada, aguardando a Qualidade: o item é avaliado de novo; se continuar não conforme, a MESMA NC é reaberta
    const aguardandoPorItem = new Map();
    for (const pl of todasAbertas) {
        if (pl.get('status') === PLANO.AGUARDANDO && !aguardandoPorItem.has(pl.get('itemId'))) aguardandoPorItem.set(pl.get('itemId'), pl);
    }

    const enviados = new Map((p.respostas || []).map((r) => [r.id, r]));
    const respostas = itens.map((item, idx) => {
        const criticidade = item.criticidade ? normCrit(item.criticidade) : null;
        const plano = planoPorItem.get(item.id);
        if (plano) {
            return {
                ...item,
                criticidade,
                valor: plano.get('respostaValor') ?? (item.tipo === 'conformidade' ? 'nao_conforme' : null),
                naoConforme: true,
                obs: plano.get('descricaoProblema') || '',
                evidencias: plano.get('evidenciaAntes') || [],
                planoId: plano.id,
                planoNumero: plano.get('numericId') || null,
            };
        }

        const env = enviados.get(item.id) || {};
        const evidencias = Array.isArray(env.evidencias) ? env.evidencias.filter((e) => e && e.url) : [];
        let valor = item.tipo === 'foto' ? null : env.valor ?? null;
        const n = idx + 1;
        const ehNA = item.tipo === 'conformidade' && valor === 'na';

        // Assinatura: lista de { nome, url } (imagem da assinatura). Não exige foto.
        if (item.tipo === 'assinatura') {
            const lista = (Array.isArray(valor) ? valor : [])
                .filter((a) => a && a.url)
                .map((a) => ({
                    nome: String(a.nome || '').trim(),
                    url: a.url,
                    name: a.name || 'assinatura.png',
                    type: a.type || 'image/png',
                    em: a.em || new Date().toISOString(),
                }));
            if (lista.some((a) => !a.nome)) {
                throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `Informe o nome de quem assinou no item ${n} ("${item.label}").`);
            }
            const minimo = Math.max(1, Number(item.minAssinaturas) || 1);
            if (item.obrigatorio && lista.length && lista.length < minimo) {
                throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `O item ${n} ("${item.label}") precisa de pelo menos ${minimo} assinatura(s).`);
            }
            valor = lista.length ? lista : null;
        }

        if (item.obrigatorio && item.tipo !== 'foto' && vazio(valor)) {
            throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `Responda o item ${n}: "${item.label}".`);
        }
        // N/A não exige foto (só justificativa); resposta positiva pode dispensar foto se o item permitir
        const fotoDispensada = ehNA || item.tipo === 'assinatura' || (item.dispensaFotoSeConforme && respostaPositiva(item, valor));
        if (!evidencias.length && !fotoDispensada) {
            throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `O item ${n} ("${item.label}") precisa de foto.`);
        }
        const naoConforme = isNaoConforme(item, valor);
        const obs = String(env.obs || '').trim();
        if (naoConforme && !obs) {
            throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `Descreva a não conformidade do item ${n} ("${item.label}").`);
        }
        if (ehNA && !obs) {
            throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `Justifique o N/A do item ${n} ("${item.label}").`);
        }
        return { ...item, criticidade, valor, naoConforme, obs, evidencias };
    });

    // reincidência numa NC que estava aguardando aprovação: reabre a mesma NC (sem duplicar)
    const reabertas = [];
    for (const r of respostas) {
        if (r.planoId || !r.naoConforme) continue;
        const pl = aguardandoPorItem.get(r.id);
        if (!pl) continue;
        r.planoId = pl.id;
        r.planoNumero = pl.get('numericId') || null;
        r.reaberta = true;
        reabertas.push({ pl, r });
    }

    const av = avaliar(respostas);
    // Passo 1 liberado pelo gestor: no passo 2, os itens que já têm NC em aberto (as que o gestor liberou)
    // entram travados e NÃO bloqueiam de novo. Só problema novo no passo 2 bloqueia.
    const ncLiberadasGestor = passo === 2 && !!exec.get('liberadoGestorPasso1');
    const travadosLiberados = ncLiberadasGestor ? respostas.filter((r) => r.planoId && !r.reaberta && planoPorItem.has(r.id)) : [];
    const avBloqueio = ncLiberadasGestor ? avaliar(respostas.filter((r) => !travadosLiberados.includes(r))) : av;
    const bloqueado = avBloqueio.bloqueado;
    const resultado = bloqueado ? 'Crítico' : av.totalNaoConformes > 0 ? 'Liberado com ressalvas' : 'Liberado';
    const agora = new Date();
    const vinculados = respostas.filter((r) => r.planoId).length;

    exec.set(`passo${passo}`, {
        executadoPor,
        executadoPorId: user.id,
        localidade: String(p.localidade).trim(),
        localidadeId: p.localidadeId || null,
        data: agora.toISOString(),
        respostas,
        obs: String(p.obs || '').trim(),
        pontuacao: av.pontuacao,
        ncPorCriticidade: av.ncPorCriticidade,
        totalNaoConformes: av.totalNaoConformes,
        resultado,
        planosVinculados: vinculados,
        ncLiberadasGestor: travadosLiberados.length,
    });
    exec.set(passo === 1 ? 'dataChegada' : 'dataSaida', agora);

    if (bloqueado) {
        exec.set('status', passo === 1 ? STATUS.P1_BLOQ : STATUS.P2_BLOQ);
        exec.set('etapaAtual', passo);
    } else if (passo === 1) {
        exec.set('status', STATUS.AG_P2);
        exec.set('etapaAtual', 2);
    } else {
        // ainda há NC liberada pelo gestor em aberto: termina como "Liberado pelo Gestor"
        exec.set('status', travadosLiberados.some((r) => bloqueiaCrit(r.criticidade)) ? STATUS.LIB_PEND : STATUS.LIBERADO);
        exec.set('etapaAtual', null);
        exec.set('dataLiberacao', agora);
    }
    addHistorico(
        exec,
        `Passo ${passo} registrado — ${resultado}` +
            (vinculados ? ` (${vinculados} item(ns) ligado(s) a não conformidade já existente)` : '') +
            (travadosLiberados.length ? ` — ${travadosLiberados.length} NC(s) liberada(s) pelo gestor no passo 1 não bloqueiam` : ''),
        user
    );
    await exec.save(null, { useMasterKey: true });

    // ---- planos abertos de checklists anteriores passam para este checklist
    const execsAnteriores = new Map();
    const transferidos = [];
    const dadosPasso = { localidade: String(p.localidade).trim(), dataChecklist: agora };
    for (const { pl, r } of reabertas) {
        pl.set('status', PLANO.ABERTO);
        pl.add('reincidencias', { em: agora.toISOString(), passo, obs: r.obs, evidencias: r.evidencias, executionId: exec.id });
        pl.set('evidenciaAntes', [...(pl.get('evidenciaAntes') || []), ...(r.evidencias || [])]);
        pl.set('respostaDada', valorLegivel(r));
        pl.set('respostaValor', r.valor);
        pl.add('historico', {
            em: agora.toISOString(),
            por: executadoPor,
            acao: `Reaberta: o problema continuou no passo ${passo} (estava aguardando aprovação da Qualidade)`,
        });
    }
    for (const pl of [...abertos, ...reabertas.map((x) => x.pl)]) {
        if (!respostas.some((r) => r.planoId === pl.id)) continue;
        pl.set(dadosPasso);
        const anterior = pl.get('execution');
        const crit = normCrit(pl.get('criticidade'));
        if (pl.get('bloqueante') === undefined) pl.set('bloqueante', bloqueiaCrit(crit));
        if (!bloqueiaCrit(crit) && !pl.get('prazo')) pl.set('prazo', somaDias(pl.createdAt || agora, PRAZO_BAIXA_DIAS));
        if (!pl.get('objetoId')) pl.set('objetoId', exec.get('objetoId'));

        if (anterior && anterior.id !== exec.id) {
            execsAnteriores.set(anterior.id, anterior);
            pl.addUnique('execucoesAnteriores', anterior.id);
            if (!pl.get('herdadoDe')) pl.set('herdadoDe', anterior.id);
            pl.set('herdadoEm', agora);
            pl.set('execution', exec);
            pl.set('passo', passo);
            pl.add('historico', {
                em: agora.toISOString(),
                por: executadoPor,
                acao: `Não conformidade em aberto vinculada ao novo checklist da embarcação (passo ${passo}), sem abrir outra`,
            });
        } else {
            pl.add('historico', { em: agora.toISOString(), por: executadoPor, acao: `Não conformidade em aberto vinculada ao passo ${passo}` });
        }
        transferidos.push(pl);
    }
    if (transferidos.length) {
        await Parse.Object.saveAll(transferidos, { useMasterKey: true });
        for (const anterior of execsAnteriores.values()) {
            addHistorico(anterior, `Não conformidades em aberto passaram para o checklist ${exec.id}`, user);
        }
        if (execsAnteriores.size) await Parse.Object.saveAll([...execsAnteriores.values()], { useMasterKey: true });
    }

    // ---- planos novos: um por não conformidade que ainda não tem plano
    const novos = respostas
        .filter((r) => r.naoConforme && !r.planoId)
        .map((r) => {
            const bloqueante = bloqueiaCrit(r.criticidade);
            const plano = new Parse.Object('ChecklistActionPlan');
            plano.set({
                execution: exec,
                template: exec.get('template'),
                passo,
                checklistName: exec.get('templateName'),
                objeto: exec.get('objeto'),
                objetoId: exec.get('objetoId'),
                localidade: dadosPasso.localidade,
                dataChecklist: agora,
                itemId: r.id,
                itemLabel: r.label,
                criticidade: r.criticidade,
                bloqueante,
                prazo: bloqueante ? null : somaDias(agora, PRAZO_BAIXA_DIAS),
                respostaDada: valorLegivel(r),
                respostaValor: r.valor,
                descricaoProblema: r.obs,
                evidenciaAntes: r.evidencias,
                comentarioDepois: '',
                evidenciaDepois: [],
                status: PLANO.ABERTO,
                abertoPor: executadoPor,
                historico: [
                    {
                        em: agora.toISOString(),
                        por: executadoPor,
                        acao: bloqueante
                            ? `Aberta no passo ${passo} (bloqueia a embarcação até ser tratada)`
                            : `Aberta no passo ${passo} — BAIXA, não bloqueia, prazo de ${PRAZO_BAIXA_DIAS} dias`,
                    },
                ],
            });
            return plano;
        });
    if (novos.length) await Parse.Object.saveAll(novos, { useMasterKey: true });

    return {
        executionId: exec.id,
        status: exec.get('status'),
        resultado,
        bloqueado,
        ncLiberadasGestor: travadosLiberados.length,
        planos: novos.length,
        planosBloqueantes: novos.filter((x) => x.get('bloqueante')).length,
        vinculados,
        reabertas: reabertas.length,
    };
});

// =====================================================================
// 2) Enviar plano para aprovação da Qualidade
// params: { planId, comentarioDepois, evidenciaDepois }
// =====================================================================
Parse.Cloud.define('checklistEnviarPlanoAprovacao', async (request) => {
    const user = exigirUsuario(request);
    const { planId, comentarioDepois, evidenciaDepois } = request.params;
    const plano = await new Parse.Query('ChecklistActionPlan').get(planId, { useMasterKey: true });

    if (![PLANO.ABERTO, PLANO.REPROVADO].includes(plano.get('status'))) {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `Esta não conformidade está "${plano.get('status')}".`);
    }
    const fotos = Array.isArray(evidenciaDepois) ? evidenciaDepois.filter((e) => e && e.url) : [];
    if (!String(comentarioDepois || '').trim()) {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Descreva o que foi feito para tratar a não conformidade.');
    }
    if (!fotos.length) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Anexe ao menos uma foto do DEPOIS.');

    plano.set('evidenciaDepois', fotos);
    plano.set('comentarioDepois', String(comentarioDepois || '').trim());
    plano.set('status', PLANO.AGUARDANDO);
    plano.set('enviadoPor', nomeUsuario(user));
    plano.set('enviadoEm', new Date());
    addHistorico(plano, 'Tratada (depois enviado) — aguardando aprovação da Qualidade', user);
    await plano.save(null, { useMasterKey: true });

    // tratar a NC já basta para liberar o passo; a Qualidade aprova depois, sem travar a embarcação
    const exec = await atualizarStatusExecucao(plano.get('execution'), user);

    const { qualidadeEmails } = await getConfig();
    const emailEnviado = await enviarEmail(
        qualidadeEmails,
        `[Qualifix] Aprovação de não conformidade #${plano.get('numericId') || ''} — ${plano.get('objeto')}`,
        htmlEmail(
            'Não conformidade tratada, aguardando aprovação',
            [
                ['Objeto', plano.get('objeto')],
                ['Checklist', plano.get('checklistName')],
                ['Passo', plano.get('passo')],
                ['Item', plano.get('itemLabel')],
                ['Criticidade', CRIT_LABEL[plano.get('criticidade')] || plano.get('criticidade')],
                ['Problema', plano.get('descricaoProblema')],
                ['Enviado por', nomeUsuario(user)],
            ],
            'Avaliar não conformidade',
            link({ plano: plano.id })
        )
    );
    return { status: plano.get('status'), emailEnviado, execucaoStatus: exec.get('status') };
});

// =====================================================================
// 3) Qualidade aprova ou reprova o plano
// params: { planId, aprovar: boolean, motivo }
// =====================================================================
Parse.Cloud.define('checklistAvaliarPlano', async (request) => {
    const user = exigirUsuario(request);
    if (!isQualidade(user)) throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'Somente a Qualidade pode aprovar não conformidades.');

    const { planId, aprovar, motivo } = request.params;
    const plano = await new Parse.Query('ChecklistActionPlan').get(planId, { useMasterKey: true });
    if (plano.get('status') !== PLANO.AGUARDANDO) {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `Esta não conformidade está "${plano.get('status')}".`);
    }

    if (aprovar) {
        plano.set('status', PLANO.APROVADO);
        plano.set('aprovadoPor', nomeUsuario(user));
        plano.set('aprovadoEm', new Date());
        addHistorico(plano, 'Aprovado pela Qualidade', user);
    } else {
        if (!String(motivo || '').trim()) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Informe o motivo da reprovação.');
        plano.set('status', PLANO.REPROVADO);
        plano.set('motivoReprovacao', String(motivo).trim());
        addHistorico(plano, `Reprovado: ${String(motivo).trim()}`, user);
    }
    await plano.save(null, { useMasterKey: true });

    let execucaoStatus = null;
    if (aprovar) {
        const exec = await atualizarStatusExecucao(plano.get('execution'), user);
        execucaoStatus = exec.get('status');
    }
    return { status: plano.get('status'), execucaoStatus };
});

// =====================================================================
// 4) Solicitar liberação com pendência ao gestor
// params: { executionId, gestorNome, gestorEmail, justificativa }
// =====================================================================
Parse.Cloud.define('checklistSolicitarLiberacao', async (request) => {
    const user = exigirUsuario(request);
    const { executionId, gestorNome, gestorEmail, justificativa } = request.params;
    const exec = await new Parse.Query('ChecklistExecution').get(executionId, { useMasterKey: true });
    const status = exec.get('status');

    if (status !== STATUS.P1_BLOQ && status !== STATUS.P2_BLOQ) {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Só é possível solicitar liberação de checklist bloqueado.');
    }
    const atual = exec.get('liberacaoPendencia');
    if (atual && atual.status === 'Solicitada') {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Já existe uma solicitação aguardando o gestor.');
    }
    if (!String(gestorNome || '').trim()) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Informe o nome do gestor.');
    if (String(justificativa || '').trim().length < 10) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Escreva uma justificativa (mín. 10 caracteres).');

    const { gestoresEmails } = await getConfig();
    const email = String(gestorEmail || '').trim().toLowerCase();
    if (!gestoresEmails.map((e) => e.toLowerCase()).includes(email)) {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Selecione um e-mail de gestor da lista.');
    }

    const passo = status === STATUS.P1_BLOQ ? 1 : 2;
    const pendentes = await new Parse.Query('ChecklistActionPlan')
        .equalTo('execution', exec)
        .notEqualTo('status', PLANO.APROVADO)
        .count({ useMasterKey: true });

    // ex.: o gestor liberou o passo 1 e agora o passo 2 bloqueou → a liberação anterior fica guardada
    if (atual && atual.status) exec.add('liberacoesAnteriores', atual);

    exec.set('liberacaoPendencia', {
        status: 'Solicitada',
        passo,
        pendentes,
        gestorNome: String(gestorNome).trim(),
        gestorEmail: email,
        justificativa: String(justificativa).trim(),
        solicitadoPor: nomeUsuario(user),
        solicitadoPorId: user.id,
        solicitadoEm: new Date().toISOString(),
    });
    addHistorico(exec, `Liberação com pendência solicitada a ${String(gestorNome).trim()} (${email})`, user);
    await exec.save(null, { useMasterKey: true });

    const emailEnviado = await enviarEmail(
        email,
        `[Qualifix] Assinatura necessária — liberação de ${exec.get('objeto')} com pendências`,
        htmlEmail(
            'Solicitação de liberação com pendências',
            [
                ['Objeto', exec.get('objeto')],
                ['Checklist', exec.get('templateName')],
                ['Bloqueado no', `Passo ${passo}`],
                ['Pendências em aberto', pendentes],
                ['Solicitado por', nomeUsuario(user)],
                ['Justificativa', String(justificativa).trim()],
            ],
            'Abrir e assinar',
            linkAssinatura(exec.id)
        )
    );
    return { emailEnviado };
});

// =====================================================================
// 5) Gestor assina (com senha) e libera
// params: { executionId, password }
// =====================================================================
async function getSolicitacaoDoGestor(executionId, user) {
    const exec = await new Parse.Query('ChecklistExecution').get(executionId, { useMasterKey: true });
    const lp = exec.get('liberacaoPendencia');
    if (!lp || lp.status !== 'Solicitada') {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Não há solicitação de liberação aguardando assinatura.');
    }
    if (!usuarioEhGestor(user, lp.gestorEmail)) {
        throw new Parse.Error(
            Parse.Error.OPERATION_FORBIDDEN,
            `Esta solicitação foi enviada para ${lp.gestorEmail}. Entre no Qualifix com esse usuário para assinar.`
        );
    }
    return { exec, lp };
}

/**
 * Gestor liberou:
 * - bloqueio no PASSO 1 → vai para "Aguardando passo 2"; o passo 2 é feito normalmente e os itens
 *   com NC do passo 1 entram travados (sem bloquear de novo).
 * - bloqueio no PASSO 2 → "Liberado pelo Gestor" (fim).
 */
function aplicarLiberacaoGestor(exec, lp, user, dados, via) {
    const agora = new Date();
    exec.set('liberacaoPendencia', { ...lp, ...dados, falhas: 0, status: 'Assinada', assinadoEm: agora.toISOString() });
    if (Number(lp.passo) === 1) {
        exec.set('status', STATUS.AG_P2);
        exec.set('etapaAtual', 2);
        exec.set('liberadoGestorPasso1', true);
        addHistorico(exec, `Gestor liberou o passo 1${via} — passo 2 liberado (as NCs do passo 1 continuam em aberto e não bloqueiam o passo 2)`, user);
    } else {
        exec.set('status', STATUS.LIB_PEND);
        exec.set('etapaAtual', null);
        exec.set('dataLiberacao', agora);
        addHistorico(exec, `Gestor assinou${via} — status alterado para "${STATUS.LIB_PEND}"`, user);
    }
}

Parse.Cloud.define('checklistAssinarLiberacao', async (request) => {
    const user = exigirUsuario(request);
    const { executionId, password } = request.params;
    const { exec, lp } = await getSolicitacaoDoGestor(executionId, user);
    await conferirSenha(user.get('username'), password);

    aplicarLiberacaoGestor(
        exec,
        lp,
        user,
        { assinadoPor: nomeUsuario(user), assinadoPorId: user.id, assinadoPorEmail: emailUsuario(user) },
        ''
    );
    await exec.save(null, { useMasterKey: true });
    return { status: exec.get('status') };
});

// =====================================================================
// 5b) Página PÚBLICA de assinatura (/checklists/assinar/:id)
// Não exige sessão: o gestor informa usuário (ou e-mail) e senha na hora.
// params: { executionId, username, password, acao: 'assinar' | 'recusar', motivo }
// =====================================================================
const MAX_TENTATIVAS = 5;
const BLOQUEIO_MIN = 15;

async function autenticar(login, password) {
    let username = String(login || '').trim();
    if (!username || !password) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Informe usuário e senha.');

    // aceita o e-mail no lugar do usuário
    if (username.includes('@')) {
        const porUsername = await new Parse.Query('_User').equalTo('username', username).first({ useMasterKey: true });
        if (!porUsername) {
            const porEmail =
                (await new Parse.Query('_User').equalTo('email', username).first({ useMasterKey: true })) ||
                (await new Parse.Query('_User').equalTo('email', username.toLowerCase()).first({ useMasterKey: true }));
            if (porEmail) username = porEmail.get('username');
        }
    }

    if (typeof Parse.User.verifyPassword === 'function') {
        // Dependendo da versão do Parse no Back4app, verifyPassword devolve um JSON simples
        // (sem .get). Por isso buscamos o usuário de verdade pelo objectId.
        const r = await Parse.User.verifyPassword(username, password, { useMasterKey: true });
        if (r && typeof r.get === 'function') return r;
        const id = r && (r.objectId || r.id);
        if (!id) throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Usuário não encontrado.');
        return new Parse.Query('_User').get(id, { useMasterKey: true });
    }
    const u = await Parse.User.logIn(username, password);
    const s = await new Parse.Query('_Session').equalTo('sessionToken', u.getSessionToken()).first({ useMasterKey: true });
    if (s) await s.destroy({ useMasterKey: true });
    return u;
}

Parse.Cloud.define('checklistLiberacaoPublica', async (request) => {
    const { executionId, username, password, acao, motivo } = request.params;
    const exec = await new Parse.Query('ChecklistExecution').get(executionId, { useMasterKey: true });
    const lp = exec.get('liberacaoPendencia');
    if (!lp || lp.status !== 'Solicitada') {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Não há solicitação de liberação aguardando assinatura.');
    }

    const agora = new Date();
    if (lp.bloqueadoAte && new Date(lp.bloqueadoAte) > agora) {
        const hora = new Date(lp.bloqueadoAte).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Manaus' });
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `Muitas tentativas com senha errada. Tente novamente após ${hora}.`);
    }

    let user;
    try {
        user = await autenticar(username, password);
    } catch (e) {
        if (e && e.code === Parse.Error.VALIDATION_ERROR && /Informe/.test(e.message)) throw e;
        const falhas = (lp.falhas || 0) + 1;
        const bloqueia = falhas >= MAX_TENTATIVAS;
        exec.set('liberacaoPendencia', {
            ...lp,
            falhas: bloqueia ? 0 : falhas,
            bloqueadoAte: bloqueia ? new Date(agora.getTime() + BLOQUEIO_MIN * 60000).toISOString() : lp.bloqueadoAte || null,
        });
        await exec.save(null, { useMasterKey: true });
        throw new Parse.Error(
            Parse.Error.VALIDATION_ERROR,
            bloqueia
                ? `Usuário ou senha incorretos. Assinatura bloqueada por ${BLOQUEIO_MIN} minutos.`
                : `Usuário ou senha incorretos. Tentativas restantes: ${MAX_TENTATIVAS - falhas}.`
        );
    }

    if (!usuarioEhGestor(user, lp.gestorEmail)) {
        throw new Parse.Error(
            Parse.Error.OPERATION_FORBIDDEN,
            `Você entrou como "${user.get('username')}" (e-mail cadastrado: ${user.get('email') || 'nenhum'}), ` +
                `mas esta solicitação foi enviada para ${lp.gestorEmail}. Entre com a conta desse e-mail.`
        );
    }

    if (acao === 'recusar') {
        if (!String(motivo || '').trim()) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Informe o motivo da recusa.');
        exec.set('liberacaoPendencia', {
            ...lp,
            falhas: 0,
            status: 'Recusada',
            motivoRecusa: String(motivo).trim(),
            recusadoPor: nomeUsuario(user),
            recusadoEm: agora.toISOString(),
        });
        addHistorico(exec, `Gestor recusou a liberação: ${String(motivo).trim()}`, user);
    } else {
        aplicarLiberacaoGestor(
            exec,
            lp,
            user,
            {
                assinadoPor: nomeUsuario(user),
                assinadoPorId: user.id,
                assinadoPorEmail: user.get('email') || user.get('username'),
                assinadoVia: 'página de assinatura (usuário e senha)',
            },
            ' com usuário e senha'
        );
    }
    await exec.save(null, { useMasterKey: true });
    return { status: exec.get('status'), liberacao: exec.get('liberacaoPendencia').status };
});

// params: { executionId, motivo }
Parse.Cloud.define('checklistRecusarLiberacao', async (request) => {
    const user = exigirUsuario(request);
    const { executionId, motivo } = request.params;
    if (!String(motivo || '').trim()) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Informe o motivo da recusa.');
    const { exec, lp } = await getSolicitacaoDoGestor(executionId, user);

    exec.set('liberacaoPendencia', {
        ...lp,
        status: 'Recusada',
        motivoRecusa: String(motivo).trim(),
        recusadoPor: nomeUsuario(user),
        recusadoEm: new Date().toISOString(),
    });
    addHistorico(exec, `Gestor recusou a liberação: ${String(motivo).trim()}`, user);
    await exec.save(null, { useMasterKey: true });
    return { status: exec.get('status') };
});

// =====================================================================
// 6) Recalcular status (usado após excluir uma não conformidade)
// params: { executionId }
// =====================================================================
Parse.Cloud.define('checklistRecalcularStatus', async (request) => {
    const user = exigirUsuario(request);
    if (!isQualidade(user)) throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'Sem permissão.');
    const exec = await atualizarStatusExecucao({ id: request.params.executionId }, user);
    return { status: exec.get('status') };
});

})();

// =====================================================================
// =====================================================================
//  NÃO CONFORMIDADES — RESPONSÁVEL + HISTÓRICO (classe Anomalies)
//  Bloco isolado (IIFE) para não colidir com nomes do resto do arquivo.
//  Usa o mesmo SMTP das outras funções (createTransporter, acima).
//
//  Campos novos em Anomalies:
//    responsavel (Pointer _User), responsavelNome, responsavelEmail,
//    responsavelDesde (Date), historico (Array)
//
//  Os saves daqui usam context.skipEmailAndLog para NÃO disparar o
//  e-mail genérico de [UPDATE] do afterSave('Anomalies') a cada troca
//  de responsável (a troca fica registrada em "historico").
// =====================================================================
// =====================================================================
(() => {

const RNC_APP_URL = process.env.APP_URL || 'https://qualifix.3nf.com.br';
const RNC_FROM = 'Qualifix <notification.ti@3nf.com.br>';
const RNC_SAVE_OPTS = { useMasterKey: true, context: { skipEmailAndLog: true } };

const rncEsc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function rncNome(user) {
    if (!user) return '';
    return user.get('fullName') || user.get('name') || user.get('username') || user.get('email') || '';
}

function rncEmail(user) {
    if (!user) return '';
    const email = String(user.get('email') || '').trim();
    if (email) return email;
    const username = String(user.get('username') || '').trim();
    return username.includes('@') ? username : '';
}

function rncData(d) {
    if (!d) return '-';
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return '-';
    return dt.toLocaleDateString('pt-BR', { timeZone: 'America/Manaus' });
}

function rncExigirUsuario(request) {
    if (!request.user) throw new Parse.Error(209, 'Sua sessão expirou. Saia e faça login novamente.');
    return request.user;
}

async function rncEnviarEmail({ para, nomePara, porNome, rnc, observacao }) {
    if (!para) return false;

    const codigo = rnc.get('numericId') ? `#${rnc.get('numericId')}` : rnc.id;
    const tipo = rnc.get('purgatory')?.name || 'Não Conformidade';
    const link = `${RNC_APP_URL.replace(/\/$/, '')}/noncompliance?rnc=${rnc.id}`;

    const linha = (rotulo, valor) =>
        `<tr><td style="padding:6px 12px;color:#666;white-space:nowrap">${rncEsc(rotulo)}</td><td style="padding:6px 12px"><b>${rncEsc(valor || '-')}</b></td></tr>`;

    const html = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#222">
      <h2 style="color:#222">${rncEsc(tipo)} ${rncEsc(codigo)} direcionada para você</h2>
      <p>Olá, ${rncEsc(nomePara || '')}. <b>${rncEsc(porNome)}</b> definiu você como responsável por esta ${rncEsc(tipo.toLowerCase())} no Qualifix.</p>
      ${observacao ? `<p style="background:#fff7ed;border-left:4px solid #f97316;padding:8px 12px"><b>Observação:</b><br>${rncEsc(observacao).replace(/\n/g, '<br>')}</p>` : ''}
      <table style="border-collapse:collapse;background:#f7f7f7;border-radius:8px;width:100%">
        ${linha('Código', codigo)}
        ${linha('Tipo', tipo)}
        ${linha('Status', rnc.get('status'))}
        ${linha('Criticidade', rnc.get('criticalityAnomalie'))}
        ${linha('Base / Local', [rnc.get('base'), rnc.get('place')].filter(Boolean).join(' / '))}
        ${linha('Equipamento', rnc.get('nameEquipament'))}
        ${linha('Data do ocorrido', rncData(rnc.get('date')))}
        ${linha('Descrição', rnc.get('resumeAnomalie'))}
      </table>
      <p style="margin:24px 0">
        <a href="${rncEsc(link)}" style="background:#f97316;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Abrir no Qualifix</a>
      </p>
      <p style="color:#999;font-size:12px">E-mail automático do Qualifix — não responda.</p>
    </div>`;

    await createTransporter().sendMail({
        from: RNC_FROM,
        to: para,
        subject: `[Qualifix] ${tipo} ${codigo} direcionada para você`,
        html,
    });
    return true;
}

// ---------------------------------------------------------------------
// Lista de usuários para "Direcionar"
// ---------------------------------------------------------------------
Parse.Cloud.define('rncListarUsuarios', async (request) => {
    rncExigirUsuario(request);

    const users = await new Parse.Query(Parse.User).limit(1000).find({ useMasterKey: true });

    return users
        .filter((u) => u.get('active') !== false && u.get('ativo') !== false)
        .map((u) => ({
            objectId: u.id,
            nome: rncNome(u),
            email: rncEmail(u),
            department: u.get('department') || '',
        }))
        .filter((u) => u.nome)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
});

// ---------------------------------------------------------------------
// Pegar para si / Direcionar
// params: { anomalyId, userId?, observacao? }
//   sem userId (ou o próprio usuário) = pegou para si
//   outro usuário                      = direcionou + e-mail
// ---------------------------------------------------------------------
Parse.Cloud.define('rncAtribuirResponsavel', async (request) => {
    const me = rncExigirUsuario(request);

    const { anomalyId, observacao } = request.params || {};
    const userId = request.params?.userId || me.id;
    if (!anomalyId) throw new Parse.Error(Parse.Error.INVALID_QUERY, 'Não conformidade não informada.');

    const rnc = await new Parse.Query('Anomalies').get(anomalyId, { useMasterKey: true });
    const eu = await new Parse.Query(Parse.User).get(me.id, { useMasterKey: true });
    const novo = userId === me.id ? eu : await new Parse.Query(Parse.User).get(userId, { useMasterKey: true });

    const atual = rnc.get('responsavel');
    if (atual && atual.id === novo.id) {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `${rncNome(novo)} já é o responsável.`);
    }

    const pegou = novo.id === eu.id;
    const agora = new Date();
    const obs = String(observacao || '').trim().slice(0, 1000);
    const deNome = rnc.get('responsavelNome') || '';

    rnc.set('responsavel', novo.toPointer());
    rnc.set('responsavelNome', rncNome(novo));
    rnc.set('responsavelEmail', rncEmail(novo));
    rnc.set('responsavelDesde', agora);
    rnc.add('historico', {
        em: agora.toISOString(),
        tipo: pegou ? 'assumiu' : 'direcionou',
        acao: pegou
            ? `${rncNome(eu)} assumiu a responsabilidade${deNome ? ` (antes: ${deNome})` : ''}`
            : `${rncNome(eu)} direcionou para ${rncNome(novo)}${deNome ? ` (antes: ${deNome})` : ''}`,
        porId: eu.id,
        porNome: rncNome(eu),
        deId: atual ? atual.id : null,
        deNome: deNome || null,
        paraId: novo.id,
        paraNome: rncNome(novo),
        observacao: obs || null,
    });

    let emailEnviado = false;
    let emailErro = null;
    if (!pegou) {
        try {
            emailEnviado = await rncEnviarEmail({
                para: rncEmail(novo),
                nomePara: rncNome(novo),
                porNome: rncNome(eu),
                rnc,
                observacao: obs,
            });
            if (!emailEnviado) emailErro = 'usuário sem e-mail cadastrado';
        } catch (e) {
            console.error('[rnc] erro ao enviar e-mail', e);
            emailErro = e.message || 'falha no envio';
        }
        rnc.add('historico', {
            em: new Date().toISOString(),
            tipo: 'email',
            acao: emailEnviado
                ? `E-mail enviado para ${rncEmail(novo)}`
                : `E-mail para ${rncNome(novo)} não enviado (${emailErro})`,
            porId: eu.id,
            porNome: 'Sistema',
            paraId: novo.id,
            paraNome: rncNome(novo),
        });
    }

    await rnc.save(null, RNC_SAVE_OPTS);

    return {
        objectId: rnc.id,
        responsavelId: novo.id,
        responsavelNome: rnc.get('responsavelNome'),
        responsavelEmail: rnc.get('responsavelEmail'),
        responsavelDesde: agora.toISOString(),
        historico: rnc.get('historico') || [],
        emailEnviado,
        emailErro,
    };
});

// ---------------------------------------------------------------------
// Registra a criação no histórico (a tela chama logo depois de criar)
// params: { anomalyId }
// ---------------------------------------------------------------------
Parse.Cloud.define('rncRegistrarCriacao', async (request) => {
    const me = rncExigirUsuario(request);
    const { anomalyId } = request.params || {};
    const rnc = await new Parse.Query('Anomalies').get(anomalyId, { useMasterKey: true });
    if ((rnc.get('historico') || []).some((h) => h.tipo === 'criou')) return { ok: true };

    const eu = await new Parse.Query(Parse.User).get(me.id, { useMasterKey: true });
    rnc.add('historico', {
        em: new Date().toISOString(),
        tipo: 'criou',
        acao: `${rncNome(eu)} registrou a não conformidade`,
        porId: eu.id,
        porNome: rncNome(eu),
    });
    await rnc.save(null, RNC_SAVE_OPTS);
    return { ok: true };
});

})();


// =====================================================================
// =====================================================================
//  CHECKLIST — RESPONSÁVEL DA NÃO CONFORMIDADE (classe ChecklistActionPlan)
//  Usado pelo web (aba Não Conformidades) e pelo app Coletor.
//  Bloco isolado (IIFE). Usa createTransporter() e rncListarUsuarios,
//  que já existem neste arquivo.
//
//  Campos em ChecklistActionPlan:
//    responsavel (Pointer _User), responsavelNome, responsavelEmail,
//    responsavelDesde (Date) e entradas novas no "historico" já existente.
// =====================================================================
// =====================================================================
(() => {

const NC_APP_URL = (process.env.APP_URL || 'https://qualifix.3nf.com.br').replace(/\/$/, '');
const NC_FROM = 'Qualifix Checklist <notification.ti@3nf.com.br>';
const NC_CRIT = { baixa: 'BAIXA', media: 'MÉDIA', alta: 'ALTA', leve: 'BAIXA', moderado: 'MÉDIA', critico: 'ALTA' };

const ncEsc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function ncNome(u) {
    if (!u) return '';
    return u.get('fullName') || u.get('name') || u.get('username') || u.get('email') || '';
}

function ncEmail(u) {
    if (!u) return '';
    const email = String(u.get('email') || '').trim();
    if (email) return email;
    const username = String(u.get('username') || '').trim();
    return username.includes('@') ? username : '';
}

function ncData(d, comHora) {
    if (!d) return '-';
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return '-';
    const opts = { timeZone: 'America/Manaus' };
    return comHora ? dt.toLocaleString('pt-BR', opts) : dt.toLocaleDateString('pt-BR', opts);
}

async function ncBuscar(className, id, msg) {
    try {
        return await new Parse.Query(className).get(id, { useMasterKey: true });
    } catch (e) {
        throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, msg);
    }
}

async function ncEnviarEmail({ para, nomePara, porNome, plano, observacao }) {
    if (!para) return false;
    const codigo = plano.get('numericId') ? `#${plano.get('numericId')}` : plano.id;
    const link = `${NC_APP_URL}/checklists?plano=${plano.id}`;
    const linha = (k, v) =>
        `<tr><td style="padding:6px 12px;color:#666;white-space:nowrap">${ncEsc(k)}</td><td style="padding:6px 12px"><b>${ncEsc(v || '-')}</b></td></tr>`;

    const html = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#222">
      <h2 style="color:#222">Não conformidade ${ncEsc(codigo)} direcionada para você</h2>
      <p>Olá, ${ncEsc(nomePara || '')}. <b>${ncEsc(porNome)}</b> definiu você como responsável por esta não conformidade no Qualifix.</p>
      ${observacao ? `<p style="background:#fff7ed;border-left:4px solid #f97316;padding:8px 12px"><b>Observação:</b><br>${ncEsc(observacao).replace(/\n/g, '<br>')}</p>` : ''}
      <table style="border-collapse:collapse;background:#f7f7f7;border-radius:8px;width:100%">
        ${linha('Código', codigo)}
        ${linha('Embarcação / Objeto', plano.get('objeto'))}
        ${linha('Checklist', plano.get('checklistName'))}
        ${linha('Item', plano.get('itemLabel'))}
        ${linha('Criticidade', NC_CRIT[plano.get('criticidade')] || plano.get('criticidade'))}
        ${linha('Status', plano.get('status'))}
        ${linha('Localidade', plano.get('localidade'))}
        ${linha('Data do checklist', ncData(plano.get('dataChecklist') || plano.createdAt, true))}
        ${plano.get('prazo') ? linha('Prazo', ncData(plano.get('prazo'))) : ''}
        ${linha('Problema', plano.get('descricaoProblema'))}
      </table>
      <p style="margin:24px 0">
        <a href="${ncEsc(link)}" style="background:#f97316;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Abrir no Qualifix</a>
      </p>
      <p style="color:#999;font-size:12px">E-mail automático do Qualifix — não responda.</p>
    </div>`;

    await createTransporter().sendMail({
        from: NC_FROM,
        to: para,
        subject: `[Qualifix] Não conformidade ${codigo} direcionada para você — ${plano.get('objeto') || ''}`,
        html,
    });
    return true;
}

// ---------------------------------------------------------------------
// params: { planId, userId?, observacao? }
//   sem userId (ou o próprio usuário) = pegou para si (sem e-mail)
//   outro usuário                      = direcionou + e-mail
// Não muda status, prazo nem bloqueio.
// ---------------------------------------------------------------------
Parse.Cloud.define('checklistAtribuirResponsavel', async (request) => {
    const me = request.user;
    if (!me) throw new Parse.Error(209, 'Sua sessão expirou. Saia e faça login novamente.');

    const { planId, observacao } = request.params || {};
    if (!planId) throw new Parse.Error(Parse.Error.INVALID_QUERY, 'Não conformidade não informada.');
    const userId = request.params?.userId || me.id;

    const plano = await ncBuscar('ChecklistActionPlan', planId, 'Não conformidade não encontrada.');
    const eu = await ncBuscar(Parse.User, me.id, 'Usuário não encontrado.');
    const novo = userId === me.id ? eu : await ncBuscar(Parse.User, userId, 'Usuário não encontrado.');

    const atual = plano.get('responsavel');
    if (atual && atual.id === novo.id) {
        throw new Parse.Error(Parse.Error.VALIDATION_ERROR, `${ncNome(novo)} já é o responsável.`);
    }

    const pegou = novo.id === eu.id;
    const agora = new Date();
    const obs = String(observacao || '').trim().slice(0, 1000);
    const deNome = plano.get('responsavelNome') || '';
    const acao = pegou
        ? `${ncNome(eu)} assumiu a responsabilidade${deNome ? ` (antes: ${deNome})` : ''}`
        : `${ncNome(eu)} direcionou para ${ncNome(novo)}${deNome ? ` (antes: ${deNome})` : ''}`;

    plano.set('responsavel', novo.toPointer());
    plano.set('responsavelNome', ncNome(novo));
    plano.set('responsavelEmail', ncEmail(novo));
    plano.set('responsavelDesde', agora);
    plano.add('historico', {
        em: agora.toISOString(),
        tipo: pegou ? 'assumiu' : 'direcionou',
        acao,
        por: ncNome(eu),
        porId: eu.id,
        porNome: ncNome(eu),
        deId: atual ? atual.id : null,
        deNome: deNome || null,
        paraId: novo.id,
        paraNome: ncNome(novo),
        observacao: obs || null,
    });

    let emailEnviado = false;
    let emailErro = null;
    if (!pegou) {
        try {
            emailEnviado = await ncEnviarEmail({ para: ncEmail(novo), nomePara: ncNome(novo), porNome: ncNome(eu), plano, observacao: obs });
            if (!emailEnviado) emailErro = 'usuário sem e-mail cadastrado';
        } catch (e) {
            console.error('[checklist] erro ao enviar e-mail do responsável', e);
            emailErro = e.message || 'falha no envio';
        }
        plano.add('historico', {
            em: new Date().toISOString(),
            tipo: 'email',
            acao: emailEnviado ? `E-mail enviado para ${ncEmail(novo)}` : `E-mail para ${ncNome(novo)} não enviado (${emailErro})`,
            por: 'Sistema',
            porId: eu.id,
            porNome: 'Sistema',
            paraId: novo.id,
            paraNome: ncNome(novo),
        });
    }

    await plano.save(null, { useMasterKey: true });

    return {
        objectId: plano.id,
        responsavelId: novo.id,
        responsavelNome: plano.get('responsavelNome'),
        responsavelEmail: plano.get('responsavelEmail'),
        responsavelDesde: agora.toISOString(),
        historico: plano.get('historico') || [],
        emailEnviado,
        emailErro,
    };
});

})();
