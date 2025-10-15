const express = require('express');
const app = express();
const port = process.env.PORT || 5000;
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
require('dotenv').config();
const stripe =require('stripe')(process.env.PAYMENT_SECRET_KEY);

//midle ware 
app.use(express.static("public")); 
app.use(cors());
app.use(express.json());
console.log(global);
const verfiJWT = (req,res,next) => {
  const authorization = req.headers.authorization;
  if(!authorization){
    return res.status(401).send({error : true, message : 'unauthorized access ataki anei'})
  }
  const token = authorization.split(" ")[1];
  jwt.verify(token,process.env.ACCESS_TOKEN_SECRET,(err,decoded) => {
    if(err){
      return res.status(401).send({error: true, message : 'unauthorized access'})
    }
    req.decoded = decoded;
    next();
  })

}
//mongodb

const uri = `mongodb+srv://${process.env.BD_USER}:${process.env.BD_PASSWORD}@cluster0.qj5o1cz.mongodb.net/?retryWrites=true&w=majority`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    const bossCollection = client.db('bossDB').collection('menu');
    const bossReview = client.db('bossDB').collection('review');
    const cartCollection = client.db('bossDB').collection('carts');
    const usersCollection = client.db('bossDB').collection('users');
    const paymentCollection = client.db('bossDB').collection('payment');
    
    app.post('/jwt', (req,res) => {
      const user = req.body;
      const token = jwt.sign(user,process.env.ACCESS_TOKEN_SECRET,{expiresIn : '1h'});
      res.send({token});
    });
    //-------------------------------------------warning use verifyJwt before using verifyAdmin
    const verifyAdmin = async (req,res,next)=>{
      const email = req.decoded.email;
      console.log(email,'verify email');
      const query ={email : email};
      const user = await usersCollection.findOne(query);
      if(user?.role !== 'admin'){
        return res.status(403).send({error: true, message: 'fobiden message'})
      }
      next();
    }
    //users related apis
    app.get('/users', async(req,res) => {
      const result = await usersCollection.find().toArray();
      res.send(result);
    })
    app.post('/users', async(req,res)=> {
      const user =req.body;
      const query = {email : user.email};
      const existhingUser = await usersCollection.findOne(query);
      if(existhingUser){
        return res.send({message : 'user already exists'})
      }
      const result = await usersCollection.insertOne(user);
      res.send(result);
    });
    //get admin
    app.get('/user/admin/:email', async(req,res)=>{
      const email = req.params.email;
      // if(req.decoded.email !== email){
      //   res.send({admin : false})
      // }
      const query = {email : email};
      const user = await usersCollection.find(query).toArray();
      const result = {admin : user[0]?.role === 'admin'};
      res.send(result);
    })
    app.patch('/users/admin/:id',async(req,res) => {
      const id = req.params.id;
      const filter = {_id : new ObjectId(id)};
      const updateDoc = {$set : {role : 'admin'}};
      const result = await usersCollection.updateOne(filter, updateDoc);
      res.send(result);
    });
    app.delete('/users/admin/:id',async(req,res) => {
      const id = req.params.id;
      const filter = {_id: new ObjectId(id)};
      const result = await usersCollection.deleteOne(filter);
      res.send(result);
    })
    //-------------------------------------------menu related item
    app.get('/menu', async(req,res) => {
        const query = {};
        req.decoded= 'mohammed';
        const service = await bossCollection.find(query).toArray();
        res.send(service);
    });
    const mohammed = (req,res,next) => {
      const query = {};
      req.decoded= 'mohammed';
      next();
    
  };
    app.delete('/menu/:id',verfiJWT,verifyAdmin,async(req,res) => {
      const id = req.params.id;
      const query = {_id : new ObjectId(id)};
      const result = await bossCollection.findOneAndDelete(query);
      res.send(result);
    })
    app.post('/menu',async(req,res) => {
      const menu = req.body;
      
      const service = await bossCollection.insertOne(menu);
      res.send(service);
    })
    //------------------------------------------------review related item
    app.get('/review',mohammed, async(req,res) => {
        const query = {};
        console.log(req.decoded,'yes')
        const service = await bossReview.find(query).toArray();
        res.send(service);
    });
    //cart related item
    app.post('/carts', async(req,res) => {
      const item = req.body;
      const service = await cartCollection.insertOne(item);
      res.send(service);
    });
    app.get('/carts',verfiJWT,async(req,res) => {
        const email = req.query.email;
        
        if(!email){
          res.send([])
        }
        const decodedEmail = req.decoded.email;
        if(email !== decodedEmail){
          return res.status(403).send({error : true, message : 'unauthorized access'})
        }
        const query = {email : email}
        const service = await cartCollection.find(query).toArray();
        res.send(service);
      

      
    });
    app.delete('/carts/:id', async(req,res) => {
      const id = req.params.id;
      const query = {_id : new ObjectId(id)};
      const service = cartCollection.deleteOne(query);
      console.log(service);
      res.send(service)
    });
    //create payment
    const calculateOrderAmount = (items) => {
      // Replace this constant with a calculation of the order's amount
      // Calculate the order total on the server to prevent
      // people from directly manipulating the amount on the client
      return 1400;
    };
    app.post("/create-payment-intent", async (req, res) => {
      const items  = req.body;

      // Create a PaymentIntent with the order amount and currency
      const paymentIntent = await stripe.paymentIntents.create({
        amount: items.price *1000 || 500,
        currency: "usd",
        // In the latest version of the API, specifying the `automatic_payment_methods` parameter is optional because Stripe enables its functionality by default.
        automatic_payment_methods: {
          enabled: true,
        },
      });
    
      res.send({
        clientSecret: paymentIntent.client_secret,
      });
    });
    app.post('/payments',verfiJWT, async(req,res) => {
      const payment = req.body;
      const result = await paymentCollection.insertOne(payment);
      res.send(result);
    })

  } finally {
    
  }
}
run().catch(console.dir);

app.get('/', (req,res) => {
    
    res.send('this is new')
});
app.listen(port,() => {
    console.log('this is boss port',port)
});