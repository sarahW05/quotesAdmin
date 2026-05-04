import express from 'express';
import mysql from 'mysql2/promise';
import session from 'express-session';
import bcrypt from 'bcrypt';

const app = express();
app.set('view engine', 'ejs');
app.use(express.static('public'));

//for Express to get values using the POST method
app.use(express.urlencoded({extended:true}));

app.use(session({
   secret: "adminKey",
   resave: false,
   saveUninitialized: false
}));

//setting up database connection pool, replace values in red
const pool = mysql.createPool({
    host: "wvulqmhjj9tbtc1w.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: "tl4zuu5y81050iso",
    password: "pur2okohagb9fe55",
    database: "zch911cy93oyqykg",
    connectionLimit: 10,
    waitForConnections: true
});

function isAuthenticated(req,res,next){
   if(req.session.authenticated){
      next();
   }
   else{
      res.redirect('/login');
   }
}

app.get('/login', (req,res)=>{
   res.render('login.ejs', {errorMsg: "", isAdmin: req.session.authenticated});
});

app.post('/login', async (req,res)=>{
   let username = req.body.username;
   let password = req.body.password;
   let sql = `SELECT *
              FROM admin
              WHERE username = ?`;
    const[rows] = await pool.query(sql, [username]);

    if(rows.length > 0){
        let matches = await bcrypt.compare(password, rows[0].password);
        if(matches){
            req.session.authenticated = true;
            req.session.username = username;
            return res.redirect('/');
        }
    }

    res.render('login.ejs', {errorMsg: "invalid username or password", isAdmin: false});
});

app.get('/logout', (req,res)=>{
    req.session.destroy();
    res.redirect('/login');
});

app.get('/addAdmin', isAuthenticated, (req,res)=>{
    res.render('addAdmin.ejs', {errorMsg: "", isAdmin: req.session.authenticated});
});

app.post('/addAdmin', isAuthenticated, async (req, res)=>{
    let username = req.body.username;
    let password = req.body.password;

    if(username === "" || password === ""){
        return res.render('addAdmin.ejs',{errorMsg: "Username and password can not be blank", isAdmin: req.session.authenticated});
    }

    let hashedPass = await bcrypt.hash(password, 10);
    let sql = `INSERT INTO admin
               (username, password)
               VALUES (?, ?)`;
    await pool.query(sql, [username, hashedPass]);

    res.redirect('/');
});

//admin 
app.get('/', isAuthenticated, (req, res) => {
   res.render('home.ejs', {isAdmin: req.session.authenticated});
});


//Gets all quotes from database and display them
app.get('/quotes', async(req, res) => {
   let sql = `SELECT quoteId, quote
              FROM quotes
              ORDER BY quote`;
   const [quotes] = await pool.query(sql);           
   res.render('quotes.ejs', {quotes, isAdmin: req.session.authenticated});
});

//Getting all info for a specific quote based on the quoteId
app.get('/updateQuote', isAuthenticated, async(req, res) => {
   let quoteId = req.query.quoteId;
   let sql = `SELECT *
              FROM quotes
              WHERE quoteId = ?`;
   const [quoteInfo] = await pool.query(sql, [quoteId]);              

   let sql2 = `SELECT authorId, firstName, lastName
               FROM authors
               ORDER BY lastName`;
   const [authorList] = await pool.query(sql2);  
   
   let sql3 = `SELECT DISTINCT category 
               FROM quotes
               ORDER BY category`;
   const[categoryList] = await pool.query(sql3);
           
   res.render('updateQuote.ejs', {quoteInfo, authorList, categoryList, isAdmin: req.session.authenticated});
});

app.post('/updateQuote', isAuthenticated, async (req, res) => {
   let quoteId = req.body.quoteId;
   let quote = req.body.quote;
   let category = req.body.category;
   let authorId = req.body.authorId;
   
   let sql = `UPDATE quotes
              SET quote = ?,
              category = ?,
              authorId = ?,
              WHERE quoteId = ?`;
   let sqlParams = [quote, category, authorId, quoteId];
   
   await pool.query(sql, sqlParams);
   res.redirect('/quotes');
})

app.get('/deleteQuote', isAuthenticated, async(req,res)=>{
    let quoteId = req.query.quoteId;

    let sql = `DELETE FROM quotes
               WHERE quoteId = ?`;
    await pool.query(sql, [quoteId]);
    res.redirect('/quotes');
});


app.get('/authors', async (req, res) => {
   let sql = `SELECT authorId, firstName, lastName
              FROM authors
              ORDER BY lastName`;
    const [authors] = await pool.query(sql);
    res.render('authors.ejs', {authors, isAdmin: req.session.authenticated});
});

//Displays the form to update an existing author
app.get('/updateAuthor', isAuthenticated, async (req, res) => {
   let authorId = req.query.authorId;
   let sql = `SELECT *, DATE_FORMAT(dob, '%Y-%m-%d') ISOdob, DATE_FORMAT(dod, '%Y-%m-%d') ISOdod
              FROM authors
              WHERE authorId = ?`;
   const [authorInfo] = await pool.query(sql, [authorId]); 
   res.render('updateAuthor.ejs', {authorInfo, isAdmin: req.session.authenticated});
});

app.post('/updateAuthor', isAuthenticated, async (req, res) => {
   let firstName = req.body.firstName;
        let lastName = req.body.lastName;
        let dob = req.body.dob;
        let dod = req.body.dod;
        let sex = req.body.sex;
        let biography = req.body.biography;
        let portrait = req.body.portrait;
        let authorId = req.body.authorId;

        let sql = `
        UPDATE authors
        SET firstName = ?,
        lastName = ?,
        dob = ?,
        dod = ?,
        sex = ?,
        biography = ?,
        portrait = ?
        WHERE authorId = ?
        `;
        let sqlParams = [firstName, lastName, dob, dod, sex, biography, portrait, authorId];

        await pool.query(sql, sqlParams);
        res.redirect('/authors');
});

app.get('/deleteAuthor', isAuthenticated, async (req,res)=> {
   let authorId = req.query.authorId;
   let sql = `DELETE FROM authors
              WHERE authorId = ?`;
   await pool.query(sql, [authorId]);
   res.redirect('/authors');
})
//route to display the form to add a new author
app.get('/addAuthor', isAuthenticated, (req, res) => {
   res.render('addAuthor.ejs', {isAdmin:req.session.authenticated});
});

//route to save the author info into the database
 //route to save author info into db
 app.post('/addAuthor', isAuthenticated, async (req, res) => {
   let firstName = req.body.firstName;
   let lastName = req.body.lastName;
   let dob = req.body.dob;
   let dod = req.body.dod;
   let sex = req.body.sex;
   let pic = req.body.pic;
   let bio = req.body.bio;

   let sql = `INSERT INTO authors
              (firstName, lastName, dob, dod, sex, portrait, biography)
              VALUES
              (?, ?, ?, ?, ?, ?, ?)`;
   let sqlParams = [firstName, lastName, dob, dod, sex, pic, bio];
   const [rows] = await pool.query(sql, sqlParams);
   res.redirect('/authors');
});

//route to display the form to add a new quote
app.get('/addQuote', isAuthenticated, async (req, res) => {
   let authorSql = `SELECT authorId, firstName, lastName
                    FROM authors
                    ORDER BY lastName`;
   
   let catSql = `SELECT DISTINCT category
                 FROM quotes
                 ORDER BY category`;

   const [authorList] = await pool.query(authorSql);
   const [categoryList] = await pool.query(catSql);
   res.render('addQuotes.ejs', {authorList, categoryList, errorMsg: "", isAdmin: req.session.authenticated});
});

app.post('/newQuote', isAuthenticated, async(req, res) => {
   let quote = req.body.quote;
   let category = req.body.category;
   let authorId = req.body.authorId;
   let sql = `INSERT INTO quotes
              (quote, category, authorId)
              VALUES (?, ?, ?)`;
    await pool.query(sql, [quote, category, authorId]);
    res.redirect('/quotes');
});


app.get("/dbTest", async(req, res) => {
   try {
        const [rows] = await pool.query("SELECT CURDATE()");
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error!");
    }
});//dbTest
app.listen(3000, ()=>{
    console.log("Express server running")
})
