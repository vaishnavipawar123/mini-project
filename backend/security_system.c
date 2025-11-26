#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/**
 * @brief Reads the entire content of a file into a new memory buffer.
 * * @param filename   The name of the file to read.
 * @param file_len   A pointer to a 'long' variable where the file size will be stored.
 * @return           A pointer to the new buffer containing the file data.
 * The caller is responsible for calling free() on this buffer.
 * Returns NULL on failure.
 */

//the star is pointer so when function is finished the pointer address will be stored in unsigned char pointer.
//an unsigned char is used to store raw byte data.and it is perfect for its work
//const char for non modifiable string.
//long *file_len: This is a bit trickier. It's a pointer to a long variable.
//This means "Give me the memory address of a variable from main, and I will put the file's size into it." This is how the function can "return" two things:
//the file data (as the main return value) and the file size (through this pointer).


//FILE -- This is a special object that C uses to keep track of the opened file. We store it in a variable named f
//perror -- gives the error message related to the last system call that failed
unsigned char* read_file(const char *filename, long *file_len) {
    FILE *f = fopen(filename, "rb"); // "rb" = read binary
    if (!f) {
        perror("Error opening input file");
        return NULL;
    }

    // Find the length of the file
    //take f as measuring tape and fseek is the cursor which can move between any deired locations on tape
    //ftell tells the current position of the cursor on tape
    //What it does: After jumping to the end, we ask, "Where is the cursor now?" The answer is the total length of the file in bytes. For example, ftell might return 50.
    //(The * is used because file_len is a pointer, which lets this function change a variable in another function).
    //SEEK_SET BRINGS BACK THE CURSOR TO THE START OF THE TAPE
    fseek(f, 0, SEEK_END);
    *file_len = ftell(f);
    fseek(f, 0, SEEK_SET);

    // Allocate memory for the whole file. ask the computer for memory needed
    //malloc stands for "memory allocate." You're telling the operating system, "Please find me a new, empty chunk of memory that is exactly *file_len bytes big."
    //buffer will hold the starting address of this new memory chunk.
    unsigned char *buffer = malloc(*file_len);
    if (!buffer) {
        fprintf(stderr, "Error: Failed to allocate memory.\n");
        fclose(f);
        return NULL;
    }

    // Read the whole file into the buffer
    //fread(where to put data, size of each item, number of items, file to read from)
    //1 byte is taken beacaouse each byte represents a single unit of data like "a"
    // as a can be written in 8 bits(1 byte)
    //size_t is an unsigned integer type used for sizes and counts.
    //why to use- it cannot be negative, its also big enough to hold the size of the largest possible object on the system.
    // On a modern 64-bit computer, size_t is a 64-bit number (which can hold numbers up to 18 quintillion).
    
    size_t bytes_read = fread(buffer, 1, *file_len, f);
    //safety check to ensure that the entire file was read successfully.
    if (bytes_read != *file_len) {
        fprintf(stderr, "Error: Failed to read the entire file.\n");
        fclose(f);
        //prevent memory leak by freeing the allocated buffer before returning NULL
        free(buffer);
        return NULL;
    }

    //close file and return the buffer 
    //here buffer is like a stak of pages containing data of file.
    fclose(f);
    return buffer;
    //read successful
}

/**
 * @brief Writes the content of a buffer to a new file.
 * * @param filename    The name of the file to write.
 * @param data        The buffer containing the data to write.
 * @param data_len    The number of bytes to write.
 * @return            0 on success, -1 on failure.
 */
int write_file(const char *filename, const unsigned char *data, long data_len) {
    FILE *f = fopen(filename, "wb"); // "wb" = write binary
    if (!f) {
        perror("Error opening output file");
        return -1;
    }

    size_t bytes_written = fwrite(data, 1, data_len, f);
    if (bytes_written != data_len) {
        fprintf(stderr, "Error: Failed to write the entire file.\n");
        fclose(f);
        return -1;
    }

    fclose(f);
    return 0;
}

/**
 * @brief Performs a repeating-key XOR operation on a buffer.
 * This function modifies the buffer in-place.
 * * @param data       The buffer of data to encrypt/decrypt.
 * @param data_len   The length of the data buffer.
 * @param key        The password/key to use.
 * @param key_len    The length of the key.
 */
void perform_xor_cipher(unsigned char *data, long data_len, const char *key, size_t key_len) {
    if (key_len == 0) {
        fprintf(stderr, "Warning: Key is empty. No encryption performed.\n");
        return;
    }

    // Loop over every byte in the data
    for (long i = 0; i < data_len; i++) {
        // data[i] = data[i] XOR key[i % key_len]
        // The "i % key_len" part is what makes the key "repeat"
        data[i] = data[i] ^ key[i % key_len];
    }
}

/**
 * @brief Prints the correct usage of the program.
 */
void print_usage(const char *program_name) {
    fprintf(stderr, "Usage: %s -e|-d <input_file> <output_file> <key1> <key2>\n", program_name);
    fprintf(stderr, "  -e : Encrypt\n");
    fprintf(stderr, "  -d : Decrypt\n");
    fprintf(stderr, "  Keys can be any text (e.g., 'password123').\n");
}

/**
 * @brief Main function: parses arguments and starts the correct operation.
 */
int main(int argc, char *argv[]) {
    // Check for the correct number of arguments
    if (argc != 6) {
        print_usage(argv[0]);
        return 1;
    }

    // Get arguments from the command line
    const char *mode = argv[1];
    const char *in_file = argv[2];
    const char *out_file = argv[3];
    const char *key1 = argv[4];
    const char *key2 = argv[5];

    size_t key1_len = strlen(key1);
    size_t key2_len = strlen(key2);

    // Make sure keys are not empty
    if (key1_len == 0 || key2_len == 0) {
        fprintf(stderr, "Error: Keys must not be empty.\n");
        return 1;
    }

    // --- Step 1: Read the input file ---
    long file_len;
    unsigned char *buffer = read_file(in_file, &file_len);
    if (!buffer) {
        return 1; // read_file already printed the error
    }

    // --- Step 2: Perform the double-layer operation ---
    if (strcmp(mode, "-e") == 0) {
        // --- ENCRYPTION ---
        // Layer 1: Apply Key 1
        perform_xor_cipher(buffer, file_len, key1, key1_len);
        // Layer 2: Apply Key 2
        perform_xor_cipher(buffer, file_len, key2, key2_len);
        
        printf("✅ Encryption successful. Output saved to %s\n", out_file);

    } else if (strcmp(mode, "-d") == 0) {
        // --- DECRYPTION ---
        // Must be in REVERSE order
        // Layer 2: Remove Key 2
        perform_xor_cipher(buffer, file_len, key2, key2_len);
        // Layer 1: Remove Key 1
        perform_xor_cipher(buffer, file_len, key1, key1_len);
        
        printf("✅ Decryption successful. Output saved to %s\n", out_file);

    } else {
        fprintf(stderr, "Invalid mode '%s'. Use -e or -d.\n", mode);
        free(buffer); // Clean up memory before exiting
        print_usage(argv[0]);
        return 1;
    }

    // --- Step 3: Write the resulting data to the output file ---
    if (write_file(out_file, buffer, file_len) != 0) {
        // write_file already printed the error
        free(buffer);
        return 1;
    }

    // --- Step 4: Clean up ---
    free(buffer); // Always free the memory you allocate!
    
    return 0;
}