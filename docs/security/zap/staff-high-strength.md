# StudyMatch - ZAP scan logged in as a staff (high strength, low threshold)

ZAP by [Checkmarx](https://checkmarx.com/).


## Summary of Alerts

| Risk Level | Number of Alerts |
| --- | --- |
| High | 2 |
| Medium | 1 |
| Low | 4 |
| Informational | 4 |




## Insights

| Level | Reason | Site | Description | Statistic |
| --- | --- | --- | --- | --- |
| Medium | Exceeded High | http://localhost:8080 | Percentage of responses with status code 4xx | 97 % |
| Low | Warning |  | ZAP errors logged - see the zap.log file for details | 422    |
| Low | Warning |  | ZAP warnings logged - see the zap.log file for details | 32    |
| Info | Informational | http://localhost:8080 | Percentage of responses with status code 2xx | 1 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with content type application/json | 97 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with content type text/csv | 1 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method DELETE | 6 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method GET | 47 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method POST | 26 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method PUT | 19 % |
| Info | Informational | http://localhost:8080 | Count of total endpoints | 199    |







## Alerts

| Name | Risk Level | Number of Instances |
| --- | --- | --- |
| Path Traversal | High | 1 |
| SQL Injection | High | 17 |
| Buffer Overflow | Medium | 3 |
| Cookie No HttpOnly Flag | Low | 1 |
| Cookie without SameSite Attribute | Low | 1 |
| Cross Site Scripting Weakness (Persistent in JSON Response) | Low | 10 |
| Cross Site Scripting Weakness (Reflected in JSON Response) | Low | 3 |
| Authentication Request Identified | Informational | 2 |
| Information Disclosure - Suspicious Comments | Informational | 3 |
| Session Management Response Identified | Informational | 2 |
| User Agent Fuzzer | Informational | Systemic |




## Alert Detail



### [ Path Traversal ](https://www.zaproxy.org/docs/alerts/6/)



##### High (Low)

### Description

The Path Traversal attack technique allows an attacker access to files, directories, and commands that potentially reside outside the web document root directory. An attacker may manipulate a URL in such a way that the web site will execute or reveal the contents of arbitrary files anywhere on the web server. Any device that exposes an HTTP-based interface is potentially vulnerable to Path Traversal.

Most web sites restrict user access to a specific portion of the file-system, typically called the "web document root" or "CGI root" directory. These directories contain the files intended for user access and the executable necessary to drive web application functionality. To access files or execute commands anywhere on the file-system, Path Traversal attacks will utilize the ability of special-characters sequences.

The most basic Path Traversal attack uses the "../" special-character sequence to alter the resource location requested in the URL. Although most popular web servers will prevent this technique from escaping the web document root, alternate encodings of the "../" sequence may help bypass the security filters. These method variations include valid and invalid Unicode-encoding ("..%u2216" or "..%c0%af") of the forward slash character, backslash characters ("..\") on Windows-based servers, URL encoded characters "%2e%2e%2f"), and double URL encoding ("..%255c") of the backslash character.

Even if the web server properly restricts Path Traversal attempts in the URL path, a web application itself may still be vulnerable due to improper handling of user-supplied input. This is a common problem of web applications that use template mechanisms or load static text from files. In variations of the attack, the original URL parameter value is substituted with the file name of one of the web application's dynamic scripts. Consequently, the results can reveal source code because the file is interpreted as text instead of an executable script. These techniques often employ additional special characters such as the dot (".") to reveal the listing of the current working directory, or "%00" NULL characters in order to bypass rudimentary file extension checks.

* URL: http://localhost:8080/categories/10
  * Node Name: `http://localhost:8080/categories/10 ()({name})`
  * Method: `PUT`
  * Parameter: `name`
  * Attack: `10`
  * Evidence: ``
  * Other Info: ``


Instances: 1

### Solution

Assume all input is malicious. Use an "accept known good" input validation strategy, i.e., use an allow list of acceptable inputs that strictly conform to specifications. Reject any input that does not strictly conform to specifications, or transform it into something that does. Do not rely exclusively on looking for malicious or malformed inputs (i.e., do not rely on a deny list). However, deny lists can be useful for detecting potential attacks or determining which inputs are so malformed that they should be rejected outright.

When performing input validation, consider all potentially relevant properties, including length, type of input, the full range of acceptable values, missing or extra inputs, syntax, consistency across related fields, and conformance to business rules. As an example of business rule logic, "boat" may be syntactically valid because it only contains alphanumeric characters, but it is not valid if you are expecting colors such as "red" or "blue."

For filenames, use stringent allow lists that limit the character set to be used. If feasible, only allow a single "." character in the filename to avoid weaknesses, and exclude directory separators such as "/". Use an allow list of allowable file extensions.

Warning: if you attempt to cleanse your data, then do so that the end result is not in the form that can be dangerous. A sanitizing mechanism can remove characters such as '.' and ';' which may be required for some exploits. An attacker can try to fool the sanitizing mechanism into "cleaning" data into a dangerous form. Suppose the attacker injects a '.' inside a filename (e.g. "sensi.tiveFile") and the sanitizing mechanism removes the character resulting in the valid filename, "sensitiveFile". If the input data are now assumed to be safe, then the file may be compromised. 

Inputs should be decoded and canonicalized to the application's current internal representation before being validated. Make sure that your application does not decode the same input twice. Such errors could be used to bypass allow list schemes by introducing dangerous inputs after they have been checked.

Use a built-in path canonicalization function (such as realpath() in C) that produces the canonical version of the pathname, which effectively removes ".." sequences and symbolic links.

Run your code using the lowest privileges that are required to accomplish the necessary tasks. If possible, create isolated accounts with limited privileges that are only used for a single task. That way, a successful attack will not immediately give the attacker access to the rest of the software or its environment. For example, database applications rarely need to run as the database administrator, especially in day-to-day operations.

When the set of acceptable objects, such as filenames or URLs, is limited or known, create a mapping from a set of fixed input values (such as numeric IDs) to the actual filenames or URLs, and reject all other inputs.

Run your code in a "jail" or similar sandbox environment that enforces strict boundaries between the process and the operating system. This may effectively restrict which files can be accessed in a particular directory or which commands can be executed by your software.

OS-level examples include the Unix chroot jail, AppArmor, and SELinux. In general, managed code may provide some protection. For example, java.io.FilePermission in the Java SecurityManager allows you to specify restrictions on file operations.

This may not be a feasible solution, and it only limits the impact to the operating system; the rest of your application may still be subject to compromise.


### Reference


* [ https://community.owasp.org/attacks/Path_Traversal ](https://community.owasp.org/attacks/Path_Traversal)
* [ https://cwe.mitre.org/data/definitions/22.html ](https://cwe.mitre.org/data/definitions/22.html)


#### CWE Id: [ 22 ](https://cwe.mitre.org/data/definitions/22.html)


#### WASC Id: 33

#### Source ID: 1

### [ SQL Injection ](https://www.zaproxy.org/docs/alerts/40018/)



##### High (Medium)

### Description

SQL injection may be possible.

* URL: http://localhost:8080/categories/
  * Node Name: `http://localhost:8080/categories/ ()({name})`
  * Method: `POST`
  * Parameter: `name`
  * Attack: `ZAP OR 1=1 -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [ZAP AND 1=1 -- ] and [ZAP OR 1=1 -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was NOT returned for the original parameter.
The vulnerability was detected by successfully retrieving more data than originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/students/
  * Node Name: `http://localhost:8080/students/ ()({name,personalEmail,degreeProgramme,curricularYear})`
  * Method: `POST`
  * Parameter: `degreeProgramme`
  * Attack: `John Doe OR 1=1 -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe AND 1=1 -- ] and [John Doe OR 1=1 -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was NOT returned for the original parameter.
The vulnerability was detected by successfully retrieving more data than originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/students/
  * Node Name: `http://localhost:8080/students/ ()({name,personalEmail,degreeProgramme,curricularYear})`
  * Method: `POST`
  * Parameter: `name`
  * Attack: `ZAP" AND "1"="1" -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [ZAP" AND "1"="1" -- ] and [ZAP" AND "1"="2" -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/students/
  * Node Name: `http://localhost:8080/students/ ()({name,personalEmail,degreeProgramme,curricularYear})`
  * Method: `POST`
  * Parameter: `personalEmail`
  * Attack: `John Doe OR 1=1 -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe AND 1=1 -- ] and [John Doe OR 1=1 -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was NOT returned for the original parameter.
The vulnerability was detected by successfully retrieving more data than originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/subject-editions/10/enrolments
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments ()({classSection,studentNumbers:[{}]})`
  * Method: `POST`
  * Parameter: `classSection`
  * Attack: `John Doe%`
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe%] and [John DoeXYZABCDEFGHIJ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/subjects/
  * Node Name: `http://localhost:8080/subjects/ ()({code,name,ects,categoryId,degrees:[{degreeId,curricularYear,semester}],edition:{academicYear,teacherNumbers:[{}],classSections:[]},weeklySessions:[{minutes,roomType}]})`
  * Method: `POST`
  * Parameter: `classSections[0]`
  * Attack: `John Doe OR 1=1 -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe AND 1=1 -- ] and [John Doe OR 1=1 -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was NOT returned for the original parameter.
The vulnerability was detected by successfully retrieving more data than originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/subjects/
  * Node Name: `http://localhost:8080/subjects/ ()({code,name,ects,categoryId,degrees:[{degreeId,curricularYear,semester}],edition:{academicYear,teacherNumbers:[{}],classSections:[]},weeklySessions:[{minutes,roomType}]})`
  * Method: `POST`
  * Parameter: `code`
  * Attack: `John Doe AND 1=1`
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe AND 1=1] and [John Doe AND 1=2]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/subjects/
  * Node Name: `http://localhost:8080/subjects/ ()({code,name,ects,categoryId,degrees:[{degreeId,curricularYear,semester}],edition:{academicYear,teacherNumbers:[{}],classSections:[]},weeklySessions:[{minutes,roomType}]})`
  * Method: `POST`
  * Parameter: `name`
  * Attack: `ZAP OR 1=1`
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [ZAP AND 1=1] and [ZAP OR 1=1]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was NOT returned for the original parameter.
The vulnerability was detected by successfully retrieving more data than originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/subjects/10/editions
  * Node Name: `http://localhost:8080/subjects/10/editions ()({academicYear,teacherNumbers:[{}],classSections:[]})`
  * Method: `POST`
  * Parameter: `classSections[0]`
  * Attack: `John Doe%`
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe%] and [John DoeXYZABCDEFGHIJ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/users/
  * Node Name: `http://localhost:8080/users/ ()({type,name,personalEmail,username})`
  * Method: `POST`
  * Parameter: `name`
  * Attack: `ZAP" AND "1"="1" -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [ZAP" AND "1"="1" -- ] and [ZAP" AND "1"="2" -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/users/
  * Node Name: `http://localhost:8080/users/ ()({type,name,personalEmail,username})`
  * Method: `POST`
  * Parameter: `personalEmail`
  * Attack: `John Doe AND 1=1 -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe AND 1=1 -- ] and [John Doe AND 1=2 -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/users/
  * Node Name: `http://localhost:8080/users/ ()({type,name,personalEmail,username})`
  * Method: `POST`
  * Parameter: `username`
  * Attack: `John Doe OR 1=1 -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe AND 1=1 -- ] and [John Doe OR 1=1 -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was NOT returned for the original parameter.
The vulnerability was detected by successfully retrieving more data than originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/categories/10
  * Node Name: `http://localhost:8080/categories/10 ()({name})`
  * Method: `PUT`
  * Parameter: `name`
  * Attack: `ZAP' AND '1'='1' -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [ZAP' AND '1'='1' -- ] and [ZAP' AND '1'='2' -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/students/10
  * Node Name: `http://localhost:8080/students/10 ()({name,personalEmail,degreeId,curricularYear})`
  * Method: `PUT`
  * Parameter: `name`
  * Attack: `ZAP' AND '1'='1' -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [ZAP' AND '1'='1' -- ] and [ZAP' AND '1'='2' -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/students/10
  * Node Name: `http://localhost:8080/students/10 ()({name,personalEmail,degreeId,curricularYear})`
  * Method: `PUT`
  * Parameter: `personalEmail`
  * Attack: `John Doe AND 1=1 -- `
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe AND 1=1 -- ] and [John Doe AND 1=2 -- ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/subject-editions/10/attendance
  * Node Name: `http://localhost:8080/subject-editions/10/attendance ()({classSection,startsAt,absences:[{studentNumber,justified}]})`
  * Method: `PUT`
  * Parameter: `classSection`
  * Attack: `John Doe%`
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe%] and [John DoeXYZABCDEFGHIJ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`
* URL: http://localhost:8080/subject-editions/10/enrolments/10/class-section
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments/10/class-section ()({classSection})`
  * Method: `PUT`
  * Parameter: `classSection`
  * Attack: `John Doe%`
  * Evidence: ``
  * Other Info: `The page results were successfully manipulated using the boolean conditions [John Doe%] and [John DoeXYZABCDEFGHIJ]
The parameter value being modified was stripped from the HTML output for the purposes of the comparison.
Data was returned for the original parameter.
The vulnerability was detected by successfully restricting the data originally returned, by manipulating the parameter.`


Instances: 17

### Solution

Do not trust client side input, even if there is client side validation in place.
In general, type check all data on the server side.
If the application uses JDBC, use PreparedStatement or CallableStatement, with parameters passed by '?'
If the application uses ASP, use ADO Command Objects with strong type checking and parameterized queries.
If database Stored Procedures can be used, use them.
Do *not* concatenate strings into queries in the stored procedure, or use 'exec', 'exec immediate', or equivalent functionality!
Do not create dynamic SQL queries using simple string concatenation.
Escape all data received from the client.
Apply an 'allow list' of allowed characters, or a 'deny list' of disallowed characters in user input.
Apply the principle of least privilege by using the least privileged database user possible.
In particular, avoid using the 'sa' or 'db-owner' database users. This does not eliminate SQL injection, but minimizes its impact.
Grant the minimum database access that is necessary for the application.

### Reference


* [ https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html ](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)


#### CWE Id: [ 89 ](https://cwe.mitre.org/data/definitions/89.html)


#### WASC Id: 19

#### Source ID: 1

### [ Buffer Overflow ](https://www.zaproxy.org/docs/alerts/30001/)



##### Medium (Medium)

### Description

Buffer overflow errors are characterized by the overwriting of memory spaces of the background web process, which should have never been modified intentionally or unintentionally. Overwriting values of the IP (Instruction Pointer), BP (Base Pointer) and other registers causes exceptions, segmentation faults, and other process errors to occur. Usually these errors end execution of the application in an unexpected way.

* URL: http://localhost:8080/students/import/preview
  * Node Name: `http://localhost:8080/students/import/preview ()(multipart:file)`
  * Method: `POST`
  * Parameter: `file`
  * Attack: `lXYsSmcjiuyxQkZLyutJpwjhfZgjKgUUjwhrCKFiWVhPcfeympmBhJiiYJhDCrIrQkhRNfnTsVRuIgNyNsXcwwasGCgcZSDjQElMDQXieCKqjWBDgkqRjKvplxodaPuFiRUWJIPcwQgRHtUCUYVIIAfQuNpstVftTbXSmOkZLlQRsxhqVvHilJYAkFqUvCsviCubVOkxSOsyOQcAcWPBUUMpNhDKMhmmvyJYyqDtIDoMTVWFCImtyaWxOhnaqmlVJTqYTZlAltmGfbUQCmIfYOGoIfMSFwKRfdkSsZXGXIZlYWFlgCbgrmsTPVhPAmovZWJVjldSMMIyGoBTGKdFGXUlyDcajiAnNYaKUHTSAIMQbDgcOIiUSaHEiWLUplyriqiasNjfvwZMjWrYclSFQTiIoCVOCiLXSrZuHVYPQWLmhaGtVJKqmnZUrymXJfslukbbfhpAjlSSmbWOvsRwueiTclFHfLIAfLVymZlrfykUMYvgJCZQICRXkOtLAoJTGPqbjFLMQRsMqxfLnIKtkycQFBQRfFMWjrgCisanhpLnGrNUWSunOXdVimILdjyCqXCWJkagiSKEQyKYayNDquVqLdRMxJukFfQBUwKiBCJKLDwUFuuhNRNNxhYJNMrXlVLVFpPRNerQRrodZFsZWMNQVvdjbkGPklvaKomVMxAsbtSUVpJsVIJhGtWYGVqKsQWxVgBAHfrClHJqMOFaPTTIqMPXyIRsAdXhRxyVFVaZEWwCpmumMMhOeWZmNgQdQfVLwskpDvflpafxnVBFGibnCYFlcGfIOalYTwLPHsMRBNPDBxcXqYIAYPmBNPgPxojqTqGXYajdILadvlVUqeHEpoAfZwjwpgeAijwkVETYTjNnobjAhJhpkRaxblPCJiPUoLReqYkfSXgumqMVhUlKrPTfHKjAvEPkNiHgAGNhyDJbmiNXNeinBWPjmHICCqAfyMDWwxIBrCSjdmVKOdtHTiAXaGRFrXdnwtbRRCVArumdoNlUafLEcIFbfLBJRTokBtelxoEwMPuHvBQNVToJHrLywyHqpyZwmFuvqRfxPnGLplfUKJsYtcBHCKQboExaqqBedROIXehlIZtQMQFltMICdpWkVAwBDdDWepmZxKUSXHEckDdFiSLAOfjScFXYgcWniQdpcjsCjWJPMcygMwnqQbEWVlxxqTrUiDMTkUTtTnNWvlivXXUoJkfxaJboxPNnOgnHoNTqqtGuBLCaMtKnekJrILxudlJFoWrBFDDfqDeWTTEuhEWISDwjpZKxWJAhoKtXsORvFndJSGhvurHJOVJNKAuhUpMBtwLtFKyjYuimGQJkleWlSGgyNjGHpMGMCxllterfYjkWVcPugPRdKOYUCNeFgNuRFdgxFESYKDREYZeSvuOllrXDNLNVqiHHRZgGbRQosXdAVHCggZTInJJroOrJbLXkatByVMhnvKkjLhuInrUxQFxGxdvntPAqWUiEFkPPxZTFfAHrZBYqdOalijZSXYKJPoMkcLdslKQmyiZUyGWGVCyfoymxjAFaQPnrkkYiEaHvxnWYBHepoYImXmVKgUuQtRjgnlrAOAlDSDnNTaDAcVuaUEABrQhtdZcoSAMUBuUSfFkteDvqqFsihMGxoacvySOjvgXHLrKRIIRIabJgpqyClwbRqZrTTgViPZqIlpypkHoXDLZnpfIOiIOQYvjrkYasJEfxlhSscYLLbZYVKeuOtLGxiHSdPeRxbjxgrMygnGLaBtEOmwYgnOFPPNdkfxWNAZWjVAVfXfmbHqcxcXVlxYscZoByQnOkalsSThAsOcsifFgQWnlwQRUvGsWvbEOOijyTqGZpUkMTFuiWSNxihxADbGUGesXUACgPtncqEssALufXoolIJvwjDDGXBMRGiEbvmKaLfJykTTFTeqFuXdVDCZuhMQRCDJNHXEhprIOsyoOyyTFufLPeHjiwbAtBxOHJgpyMwUodjpbPJCnVCjuktOSrIklmGyTLJNefUoZfZVXwIWmuYBitIQJXLpaRXFxephjXVesqlSoHrHgXDjOnwVeUIKeVqcbjbZpDbCbFgUHdVfdjNQJxuabvpyTVjsLJFkGV`
  * Evidence: `Connection: close`
  * Other Info: `Potential Buffer Overflow. The script closed the connection and threw a 500 Internal Server Error.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/import%3FreplacePublished=false
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/import (replacePublished)(multipart:file)`
  * Method: `POST`
  * Parameter: `file`
  * Attack: `lPRPIXqjcmNZRddiWJKFQDXHqwJqWLshELaDuSXPFTWDNClHjBOAnZFUEqAYZNhaeiKNlkemmDycfTZwPcHerGVQuqrdDIusDNcEEudTaZTXEMxQTZRVKMGHCBKotpJYRHdoVwDEnDVTmBjgBVqMdAhCTUHgbDVnPGGfHFySAkrLsEVbJDvVnooNHSwPECwhVWrhpqgDKtdPatLmRYiykTNPeqbGnDpNrCgadIXJFvJqFTPDXVwcyVikudiNBwqLOTeghyYXFskshpxugSPUKQysnsVBJEEjYLqWDNAyfuYfxFrpHETtCAZPkXaAeliiNgxEepPPJKGrnfHmFPTSPYnEbyXOrZnPhdFfTCdsuXtJRUirmXdTTlBKVeZpjNfEucpvwoQDhlAMkyMKRBbyiBHdLpdbpqJBsaArWCskwIjcMRdcskQTQoalastVAlOWJuxadrUrbFsEKTXYVjvneGPMlhljuuUbThvGcHUkZVkqMOVYiwbliJdPVABMXbIKoZnkTwZeAOiYCZhWKhVaSBjIASsusCgORHeNSOmUHSGYXLcWNfjfgBTbwTiSGlinCnQWGLWSniOfcRhgDPXvgWNmeQwgvVhyOsMFMumOoDLjeWqJNshebVjjtFTMIkSUuctYroCZSEYeCIGZySWaufUDlbkivkUQLqPAPZltDhSVVPcybniAnmbkKToaMUEDybdlYZTdFBAfiMswYwFKpAfjUwTHnLfyviFYEHUqXEFfXEUnwBxjBuladDTmvPkqUTDufTvNfLfVcxxQtefJaiXPgikSQMeqtLgwGTdvZFZgNWktOUrlmypvZFhJFWfgCYxEAFcwxcAdMKfPKroJxlEHMZjfjcCjtcNKKGrGDUWlsJPRutXJNqPgyWGQWXPOXbbLLraVfrARiEqPMWuKWMVTNrvolvPLnBjvKkgnsvyJKiIHhCocYLMLdLtZhQFOxwCrokmPbfTYMeyHOyXBMWBHSgqNkpsbAfVxyMdrPytSSmaoRfgknkZGTRvNTLmEaEVAuoKJCynxAyvGMXlnRxnOIWuguoNEZlOEIinYexKrpmNkeCHCBhoyxAGCyttuwQaTjZELKjAlEBDrYhpqDcGGCSPXPJyHUWHDaqjSUWlbJZIjjAtJcobZPOqmXjpGgElMDVbyUKWyLhqsEKPrCqsgIIKvgQutIaKHcWaowojEHXAIkbCtwacCFoCNvWGvhoUYfiRcDiLSeSdqfUEgrrUXodWlsLYGSghaOuktdsMVEJhMLBwfsWNwTkLBjYhXTiJxpHJeuYyekyxmJwbZSoBCqCessbcHYlgpPZHfaFvXqrcJmWyePmNyNtoswvdFVWthwOaTEwkbkFUlovdxqPoZwnosZkLLBrPbWlRkLjNrEyIhalIdZrCkClkOKhNUZVeIgPDsksVXuVhlVxaFWyLlvEiRiWWdtuDxXBRCeDpPrXRZrIrFSTgEbkcnxguqnjfnoLxGJBYdfjXLOvamcNSJhLDslvfsNrpOnwlKZawSlNIpYDGnfONisZroUhfkMNaMZuCrapdkuwMClxaHkPrGhdkdONPawcfAUWQNLbohXvIAkIfydiNoVpGcInlQvokcWwkaSNeQrRSNKAEeXgeKTuHscoFjMIngNJPTPXTOBqSqkebMTNjpbUWSmkkxGMfHrmQaKIEuBLKhVZApwvRhcQLaPnljWqpAvCflRWLDIyWrDywNMtieedstFdWCvaXagMVBpwsOtQTrMnDVQZjiwumHqtaUtnGWFYCerZPWZAwyVxLfZlDCQgwBraWdqPathAfRqONEfPaJVnaOpvgbkuGracogwxIjKaiikLYxcLsNPPpbDpeuutTGtrWcRPBNsXtcWKviRolOpxpSkQRQqfIymLGAjvqunBQUneolOsgeJwxGXEcmDmNqrODtSAMdkqSBdLVTxmlWFmXNbiqKjnLodSpvDhAxGkUcyqfPGTNQCPvpLQyXRWYLqfgUyDNjRTtmvqlekCjpWgwOnDndchMHGJvhXVekqmgmnaktjuvyXQYWwrgOlLtqEPSRZboZWgomxSFdYDpcEZlpWQwaVaUItOgwhgwJruInrrRBOTjrAVkE`
  * Evidence: `Connection: close`
  * Other Info: `Potential Buffer Overflow. The script closed the connection and threw a 500 Internal Server Error.`
* URL: http://localhost:8080/subject-editions/10/enrolments/import%3FclassSection=classSection
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments/import (classSection)(multipart:file)`
  * Method: `POST`
  * Parameter: `file`
  * Attack: `xhWxakPfpPCcPcMcZaDWyPoQHgVgojUGGiHrBudZcOlEgCFrHcfplxWsLAoJLWEtHSRSoraGWKHZiRlSeACKkAmHdAMkbXdRTAvBOhmqraSRMvgwUdwlUsVDaVVLLidCuBKZpMxCqcXCQqbToZsDMStPdycFLSTJelIWMdXtQphRXrwWiavhYvGuTTJmudeelOWBFsxJqEVGRTaoXmCVFOlusWUSUcVjaqGoCfleJWKfLmunhZWtyOejkfLlVWrTMbxseKTqnyQeuWOpSqmYMiKPCeSXhgpYBZFaULDqPVpvPTqytMCveugnMTLxMSZNYrRxyLanYFBEpQJjyZskExnLKYAQBBoonIodJTpmeMUBhNrYlPVSmUrCnLrJLSviCiLnemBAtHWprjcZTgvEnLOKJVxOdGDAnYLFCJmfUSqZiRCAUiCRiokkNTVOnhgMtUKPviSqAvkxySWEHyvKybJMgBAraNjvvwjBYdvHmoArZtJSyEsgvSSnKPfnKDsFamddlBMciXsTWLonnCQVuqqfDngCbWTbkpYhXVpwhdiDraOqYajPorNleYdaXolEBKSxhxfkNWwaNCNSkCFNVgroWmxafrSArMIqMQLeAhiGCRscKHCcjtLwaPpkfqLRfqugDxuIhCfPdBMalDKSFCoUWfbjcjInFXIAISPOvqnVPXIKyUtVRaCcxxisqQxCQdvMcEiiiDvDXjHfMOmasfAAUuUnCDWKjTrpQRudQTXutijGqiYfgcHgrbWqZwbAmUqEVrsEfdOpXhBHXiYujJVtUuTiaPsqtnIBsbxeglCUZdIDDsJIKKXRnoBgZkUtyrhuZFuBkIVOjbUDgaSjSSRPdslMLrsinVLmkgJaLEiJUTxShxFWaAQtlDpDHoZEQgxGlAOdCBpNPpbBMBnkYmyxMrMdJsmgSiknlMeoBEAhqaVvloiqBNpUHKupveOgoLbtlqhdHnxEpxFgGfrdHgeWZTZaDxypyExbVvqnsTpWDHlBvosxcoJlhsbsYshTnHtpDsIwfsSmfYysHImvaQRemldBHClnpwPbxTFCXnyeQbWqmcPHKvbKyScfgbBFkbeYLpVAmjNSdvBleCYblnTYmrdvSoaRlOmQVmlDTjXGWweMBCcAJXSDJFRnbRlFALOYwfBBhfEStwsdwCwrkiARgoAwoMKoiZvqHdraQjTywOEeVnjJOkCqZpGGGeFAKQxoPlmcmTeTQEAohSbWUrchdAIdmXssyMpoGOkOxSyTLYsSPeVGbJMvrktWsuXSoGfedGDRhQjdRnamGrflKUeWJDbcLMEPyBUtCPTHebOROtUdKXpIAdoLyTAZBQjSRfjxEIUXQTlYutdAuMWpDOvLkghmOQypYSsCGbZuSLyeMhaBidXhdKfnqtWichijMnMrrsQdtUCwbJrFYVHEgquMLBZcOvHNVYQfPQAijJQksMbqmnqEDNkGPVtpgmTnLTUnJgihNXisayvRYrYckNwWfxeQSnmZyhXCsKJvyvgqrmipvirPIfeBdCyaghvuUQUyXDkXWQhvHQZviQOCQEnWrQIrsBnbgHBmVquFHaNwZvwdEEwBqJFGYTBjdGZPBfRxmJRrfBqufMiMMjqNgtOPpSojABsrxjCONjnXLWJxdaNAlRluiMSAsEpGgHASHpkjyjaNopFlgKkwtxktPqajWIBMZkpiVmMToYyVkvbcZxLdxEVdePFRLcaUNtbvZPVXxnrwHJcRhVBfHuvFOhuHWeBZLfBTnBOQkIWSyZjGgVvBYuDUxeAaCGbDGcyRDRgKMNaHqbRVYcERRHMKGUCxWuyJhNqXrVCVyWCQBYvHuBqSoCFicNwsZxwSJZCjsRvseNIGAAVAVXHZxJonrNDeUiandRgYgsbmqcreNaGmyypdQnLXCdPfoYapeRZcSLlNgXcOqrSoYcoUrGPrGqesuvvBFFceHWOvLLHpyrWElBUIqgaoshjwKcsyleZUBIMZRLhDrFckSnxrhQqSyTMsHGcDdfhBvjROCxhaitmkNyfpibbviLCTHWvsdBABIeSisxNoSofgKLeOOxxrBrGRcgerTsZUKrafutBfdgBQBOuttDhd`
  * Evidence: `Connection: close`
  * Other Info: `Potential Buffer Overflow. The script closed the connection and threw a 500 Internal Server Error.`


Instances: 3

### Solution

Rewrite the background program using proper return length checking. This will require a recompile of the background executable.

### Reference


* [ https://community.owasp.org/attacks/Buffer_overflow_attack ](https://community.owasp.org/attacks/Buffer_overflow_attack)


#### CWE Id: [ 120 ](https://cwe.mitre.org/data/definitions/120.html)


#### WASC Id: 7

#### Source ID: 1

### [ Cookie No HttpOnly Flag ](https://www.zaproxy.org/docs/alerts/10010/)



##### Low (Medium)

### Description

A cookie has been set without the HttpOnly flag, which means that the cookie can be accessed by JavaScript. If a malicious script can be run on this page then the cookie will be accessible and can be transmitted to another site. If this is a session cookie then session hijacking may be possible.

* URL: http://localhost:8080/users/me
  * Node Name: `http://localhost:8080/users/me`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``


Instances: 1

### Solution

Ensure that the HttpOnly flag is set for all cookies.

### Reference


* [ https://community.owasp.org/HttpOnly ](https://community.owasp.org/HttpOnly)


#### CWE Id: [ 1004 ](https://cwe.mitre.org/data/definitions/1004.html)


#### WASC Id: 13

#### Source ID: 3

### [ Cookie without SameSite Attribute ](https://www.zaproxy.org/docs/alerts/10054/)



##### Low (Medium)

### Description

A cookie has been set without the SameSite attribute, which means that the cookie can be sent as a result of a 'cross-site' request. The SameSite attribute is an effective counter measure to cross-site request forgery, cross-site script inclusion, and timing attacks.

* URL: http://localhost:8080/users/me
  * Node Name: `http://localhost:8080/users/me`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``


Instances: 1

### Solution

Ensure that the SameSite attribute is set to either 'lax' or ideally 'strict' for all cookies.

### Reference


* [ https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-cookie-same-site ](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-cookie-same-site)


#### CWE Id: [ 1275 ](https://cwe.mitre.org/data/definitions/1275.html)


#### WASC Id: 13

#### Source ID: 3

### [ Cross Site Scripting Weakness (Persistent in JSON Response) ](https://www.zaproxy.org/docs/alerts/40014/)



##### Low (Low)

### Description

A XSS attack was found in a JSON response, this might leave content consumers vulnerable to attack if they don't appropriately handle the data (response).

* URL: http://localhost:8080/categories/
  * Node Name: `http://localhost:8080/categories/`
  * Method: `GET`
  * Parameter: `name`
  * Attack: `<script>alert(1);</script>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/categories/
  * Node Name: `http://localhost:8080/categories/`
  * Method: `GET`
  * Parameter: `status`
  * Attack: `<script>alert(1);</script>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/categories/
  * Node Name: `http://localhost:8080/categories/`
  * Method: `GET`
  * Parameter: `«number»`
  * Attack: `<script>alert(1);</script>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/subjects/
  * Node Name: `http://localhost:8080/subjects/`
  * Method: `GET`
  * Parameter: `name`
  * Attack: `<script>alert(1);</script>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/tickets/mine
  * Node Name: `http://localhost:8080/tickets/mine`
  * Method: `GET`
  * Parameter: `categoryId`
  * Attack: `<script>alert(1);</script>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/tickets/mine
  * Node Name: `http://localhost:8080/tickets/mine`
  * Method: `GET`
  * Parameter: `subject`
  * Attack: `<script>alert(1);</script>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/tickets/mine
  * Node Name: `http://localhost:8080/tickets/mine`
  * Method: `GET`
  * Parameter: `subjectId`
  * Attack: `<script>alert(1);</script>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/helpdesk/tickets/10/replies
  * Node Name: `http://localhost:8080/helpdesk/tickets/10/replies ()({text})`
  * Method: `POST`
  * Parameter: `number`
  * Attack: `<script>alert(1);</script>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/helpdesk/tickets/10/replies
  * Node Name: `http://localhost:8080/helpdesk/tickets/10/replies ()({text})`
  * Method: `POST`
  * Parameter: `text`
  * Attack: `<script>alert(1);</script>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/helpdesk/tickets/10/replies
  * Node Name: `http://localhost:8080/helpdesk/tickets/10/replies ()({text})`
  * Method: `POST`
  * Parameter: `«id»`
  * Attack: `<script>alert(1);</script>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`


Instances: 10

### Solution

Phase: Architecture and Design
Use a vetted library or framework that does not allow this weakness to occur or provides constructs that make this weakness easier to avoid.
Examples of libraries and frameworks that make it easier to generate properly encoded output include Microsoft's Anti-XSS library, the OWASP ESAPI Encoding module, and Apache Wicket.

Phases: Implementation; Architecture and Design
Understand the context in which your data will be used and the encoding that will be expected. This is especially important when transmitting data between different components, or when generating outputs that can contain multiple encodings at the same time, such as web pages or multi-part mail messages. Study all expected communication protocols and data representations to determine the required encoding strategies.
For any data that will be output to another web page, especially any data that was received from external inputs, use the appropriate encoding on all non-alphanumeric characters.
Consult the XSS Prevention Cheat Sheet for more details on the types of encoding and escaping that are needed.

Phase: Architecture and Design
For any security checks that are performed on the client side, ensure that these checks are duplicated on the server side, in order to avoid CWE-602. Attackers can bypass the client-side checks by modifying values after the checks have been performed, or by changing the client to remove the client-side checks entirely. Then, these modified values would be submitted to the server.

If available, use structured mechanisms that automatically enforce the separation between data and code. These mechanisms may be able to provide the relevant quoting, encoding, and validation automatically, instead of relying on the developer to provide this capability at every point where output is generated.

Phase: Implementation
For every web page that is generated, use and specify a character encoding such as ISO-8859-1 or UTF-8. When an encoding is not specified, the web browser may choose a different encoding by guessing which encoding is actually being used by the web page. This can cause the web browser to treat certain sequences as special, opening up the client to subtle XSS attacks. See CWE-116 for more mitigations related to encoding/escaping.

To help mitigate XSS attacks against the user's session cookie, set the session cookie to be HttpOnly. In browsers that support the HttpOnly feature (such as more recent versions of Internet Explorer and Firefox), this attribute can prevent the user's session cookie from being accessible to malicious client-side scripts that use document.cookie. This is not a complete solution, since HttpOnly is not supported by all browsers. More importantly, XMLHTTPRequest and other powerful browser technologies provide read access to HTTP headers, including the Set-Cookie header in which the HttpOnly flag is set.

Assume all input is malicious. Use an "accept known good" input validation strategy, i.e., use an allow list of acceptable inputs that strictly conform to specifications. Reject any input that does not strictly conform to specifications, or transform it into something that does. Do not rely exclusively on looking for malicious or malformed inputs (i.e., do not rely on a deny list). However, deny lists can be useful for detecting potential attacks or determining which inputs are so malformed that they should be rejected outright.

When performing input validation, consider all potentially relevant properties, including length, type of input, the full range of acceptable values, missing or extra inputs, syntax, consistency across related fields, and conformance to business rules. As an example of business rule logic, "boat" may be syntactically valid because it only contains alphanumeric characters, but it is not valid if you are expecting colors such as "red" or "blue."

Ensure that you perform input validation at well-defined interfaces within the application. This will help protect the application even if a component is reused or moved elsewhere.
	

### Reference


* [ https://community.owasp.org/attacks/xss/ ](https://community.owasp.org/attacks/xss/)
* [ https://cwe.mitre.org/data/definitions/79.html ](https://cwe.mitre.org/data/definitions/79.html)


#### CWE Id: [ 79 ](https://cwe.mitre.org/data/definitions/79.html)


#### WASC Id: 8

#### Source ID: 1

### [ Cross Site Scripting Weakness (Reflected in JSON Response) ](https://www.zaproxy.org/docs/alerts/40012/)



##### Low (Low)

### Description

A XSS attack was reflected in a JSON response, this might leave content consumers vulnerable to attack if they don't appropriately handle the data (response).

* URL: http://localhost:8080/helpdesk/tickets/10/replies
  * Node Name: `http://localhost:8080/helpdesk/tickets/10/replies ()({text})`
  * Method: `POST`
  * Parameter: `text`
  * Attack: `<scrIpt>alert(1);</scRipt>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/tickets/
  * Node Name: `http://localhost:8080/tickets/ ()({category,subject,description})`
  * Method: `POST`
  * Parameter: `subject`
  * Attack: `<scrIpt>alert(1);</scRipt>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`
* URL: http://localhost:8080/degrees/10
  * Node Name: `http://localhost:8080/degrees/10 ()({name})`
  * Method: `PUT`
  * Parameter: `name`
  * Attack: `<scrIpt>alert(1);</scRipt>`
  * Evidence: ``
  * Other Info: `Raised with LOW confidence as the Content-Type is not HTML.`


Instances: 3

### Solution

Phase: Architecture and Design
Use a vetted library or framework that does not allow this weakness to occur or provides constructs that make this weakness easier to avoid.
Examples of libraries and frameworks that make it easier to generate properly encoded output include Microsoft's Anti-XSS library, the OWASP ESAPI Encoding module, and Apache Wicket.

Phases: Implementation; Architecture and Design
Understand the context in which your data will be used and the encoding that will be expected. This is especially important when transmitting data between different components, or when generating outputs that can contain multiple encodings at the same time, such as web pages or multi-part mail messages. Study all expected communication protocols and data representations to determine the required encoding strategies.
For any data that will be output to another web page, especially any data that was received from external inputs, use the appropriate encoding on all non-alphanumeric characters.
Consult the XSS Prevention Cheat Sheet for more details on the types of encoding and escaping that are needed.

Phase: Architecture and Design
For any security checks that are performed on the client side, ensure that these checks are duplicated on the server side, in order to avoid CWE-602. Attackers can bypass the client-side checks by modifying values after the checks have been performed, or by changing the client to remove the client-side checks entirely. Then, these modified values would be submitted to the server.

If available, use structured mechanisms that automatically enforce the separation between data and code. These mechanisms may be able to provide the relevant quoting, encoding, and validation automatically, instead of relying on the developer to provide this capability at every point where output is generated.

Phase: Implementation
For every web page that is generated, use and specify a character encoding such as ISO-8859-1 or UTF-8. When an encoding is not specified, the web browser may choose a different encoding by guessing which encoding is actually being used by the web page. This can cause the web browser to treat certain sequences as special, opening up the client to subtle XSS attacks. See CWE-116 for more mitigations related to encoding/escaping.

To help mitigate XSS attacks against the user's session cookie, set the session cookie to be HttpOnly. In browsers that support the HttpOnly feature (such as more recent versions of Internet Explorer and Firefox), this attribute can prevent the user's session cookie from being accessible to malicious client-side scripts that use document.cookie. This is not a complete solution, since HttpOnly is not supported by all browsers. More importantly, XMLHTTPRequest and other powerful browser technologies provide read access to HTTP headers, including the Set-Cookie header in which the HttpOnly flag is set.

Assume all input is malicious. Use an "accept known good" input validation strategy, i.e., use an allow list of acceptable inputs that strictly conform to specifications. Reject any input that does not strictly conform to specifications, or transform it into something that does. Do not rely exclusively on looking for malicious or malformed inputs (i.e., do not rely on a deny list). However, deny lists can be useful for detecting potential attacks or determining which inputs are so malformed that they should be rejected outright.

When performing input validation, consider all potentially relevant properties, including length, type of input, the full range of acceptable values, missing or extra inputs, syntax, consistency across related fields, and conformance to business rules. As an example of business rule logic, "boat" may be syntactically valid because it only contains alphanumeric characters, but it is not valid if you are expecting colors such as "red" or "blue."

Ensure that you perform input validation at well-defined interfaces within the application. This will help protect the application even if a component is reused or moved elsewhere.
	

### Reference


* [ https://community.owasp.org/attacks/xss/ ](https://community.owasp.org/attacks/xss/)
* [ https://cwe.mitre.org/data/definitions/79.html ](https://cwe.mitre.org/data/definitions/79.html)


#### CWE Id: [ 79 ](https://cwe.mitre.org/data/definitions/79.html)


#### WASC Id: 8

#### Source ID: 1

### [ Authentication Request Identified ](https://www.zaproxy.org/docs/alerts/10111/)



##### Informational (High)

### Description

The given request has been identified as an authentication request. The 'Other Info' field contains a set of key=value lines which identify any relevant fields. If the request is in a context which has an Authentication Method set to "Auto-Detect" then this rule will change the authentication to match the request identified.

* URL: http://localhost:8080/users/reset-password
  * Node Name: `http://localhost:8080/users/reset-password ()({email,code,newPassword})`
  * Method: `POST`
  * Parameter: `email`
  * Attack: ``
  * Evidence: `newPassword`
  * Other Info: `userParam=email
userValue=zaproxy@example.com
passwordParam=newPassword`
* URL: http://localhost:8080/users/login
  * Node Name: `http://localhost:8080/users/login ()({email,password})`
  * Method: `POST`
  * Parameter: `email`
  * Attack: ``
  * Evidence: `password`
  * Other Info: `userParam=email
userValue=sofia.staff@studymatch.com
passwordParam=password`


Instances: 2

### Solution

This is an informational alert rather than a vulnerability and so there is nothing to fix.

### Reference


* [ https://www.zaproxy.org/docs/desktop/addons/authentication-helper/auth-req-id/ ](https://www.zaproxy.org/docs/desktop/addons/authentication-helper/auth-req-id/)



#### Source ID: 3

### [ Information Disclosure - Suspicious Comments ](https://www.zaproxy.org/docs/alerts/10027/)



##### Informational (Medium)

### Description

The response appears to contain suspicious comments which may help an attacker.

* URL: http://localhost:8080/helpdesk/tickets/10
  * Node Name: `http://localhost:8080/helpdesk/tickets/10`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `ext":"<xsl:value-of select=\"system-property('`
  * Other Info: `The following pattern was used: \bSELECT\b and was detected in likely comment: "<!--","createdAt":"2026-12-04T22:24:37.964359"},{"id":155,"authorNumber":50001,"authorName":"Sofia Staff","authorRole":"STAFF","", see evidence field for the suspicious comment/snippet.`
* URL: http://localhost:8080/tickets/mine
  * Node Name: `http://localhost:8080/tickets/mine`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `ect":"<xsl:value-of select=\"system-property('`
  * Other Info: `The following pattern was used: \bSELECT\b and was detected 2 times, the first in likely comment: "<!--","status":"OPEN","createdAt":"2026-12-04T22:43:25.505468","updatedAt":"2026-12-04T22:43:25.505468"},{"id":2503,"category":"", see evidence field for the suspicious comment/snippet.`
* URL: http://localhost:8080/helpdesk/tickets/10/replies
  * Node Name: `http://localhost:8080/helpdesk/tickets/10/replies ()({text})`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `ext":"<xsl:value-of select=\"system-property('`
  * Other Info: `The following pattern was used: \bSELECT\b and was detected in likely comment: "<!--","createdAt":"2026-12-04T22:24:37.964359"},{"id":155,"authorNumber":50001,"authorName":"Sofia Staff","authorRole":"STAFF","", see evidence field for the suspicious comment/snippet.`


Instances: 3

### Solution

Remove all comments that return information that may help an attacker and fix any underlying problems they refer to.

### Reference



#### CWE Id: [ 615 ](https://cwe.mitre.org/data/definitions/615.html)


#### WASC Id: 13

#### Source ID: 3

### [ Session Management Response Identified ](https://www.zaproxy.org/docs/alerts/10112/)



##### Informational (Medium)

### Description

The given response has been identified as containing a session management token. The 'Other Info' field contains a set of header tokens that can be used in the Header Based Session Management Method. If the request is in a context which has a Session Management Method set to "Auto-Detect" then this rule will change the session management to use the tokens identified.

* URL: http://localhost:8080/users/me
  * Node Name: `http://localhost:8080/users/me`
  * Method: `GET`
  * Parameter: `JSESSIONID`
  * Attack: ``
  * Evidence: `JSESSIONID`
  * Other Info: `cookie:JSESSIONID
cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/login
  * Node Name: `http://localhost:8080/users/login ()({email,password})`
  * Method: `POST`
  * Parameter: `JSESSIONID`
  * Attack: ``
  * Evidence: `JSESSIONID`
  * Other Info: `cookie:JSESSIONID`


Instances: 2

### Solution

This is an informational alert rather than a vulnerability and so there is nothing to fix.

### Reference


* [ https://www.zaproxy.org/docs/desktop/addons/authentication-helper/session-mgmt-id/ ](https://www.zaproxy.org/docs/desktop/addons/authentication-helper/session-mgmt-id/)



#### Source ID: 3

### [ User Agent Fuzzer ](https://www.zaproxy.org/docs/alerts/10104/)



##### Informational (Medium)

### Description

Check for differences in response based on fuzzed User Agent (eg. mobile sites, access as a Search Engine Crawler). Compares the response statuscode and the hashcode of the response body with the original response.

* URL: http://localhost:8080/categories/
  * Node Name: `http://localhost:8080/categories/`
  * Method: `GET`
  * Parameter: `Header User-Agent`
  * Attack: `Mozilla/4.0 (compatible; MSIE 8.0; Windows NT 6.1)`
  * Evidence: ``
  * Other Info: ``
* URL: http://localhost:8080/degrees/
  * Node Name: `http://localhost:8080/degrees/`
  * Method: `GET`
  * Parameter: `Header User-Agent`
  * Attack: `Mozilla/4.0 (compatible; MSIE 7.0; Windows NT 6.0)`
  * Evidence: ``
  * Other Info: ``
* URL: http://localhost:8080/degrees/
  * Node Name: `http://localhost:8080/degrees/`
  * Method: `GET`
  * Parameter: `Header User-Agent`
  * Attack: `Mozilla/4.0 (compatible; MSIE 8.0; Windows NT 6.1)`
  * Evidence: ``
  * Other Info: ``

Instances: Systemic


### Solution



### Reference


* [ https://owasp.org/projects/web-security-testing-guide ](https://owasp.org/projects/web-security-testing-guide)



#### Source ID: 1


