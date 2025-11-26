To create and write input.txt===> "echo "This is a secret message for my project." > input.txt"
[to encrypt]===> "security_system -e input.txt encrypted.bin <Key1> <Key2>"
[to decrypt]===> "security_system -d encrypted.bin decrypted.txt <Key1> <Key2>"


remenmer === the after -e or -d the first file is input second file is output with extensions
-e represents encrypt
-d represents decrypt

the output can be in any form desireable txt if yoy want bin also works bin adds more mestiourios look as it cant be vived normally and also has no thumbnail

same for the input

remember as it uses XOR so  using the same key twice during incryption causes the encryption to revert itself and giving the input as output 
{
data^Xor(key)=encryption

encryption^Xor(Key)=data
}

we selected xor specially because the same function can be used to encrypt and decrypt uses less lines of code and complexity but does not hamper out encryption strength.

there is also a problem if by any means the hacker gets 1 txt decoded he can know the key directly so hence we use the 2ble layer which is imperciable 
